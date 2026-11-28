-- Masaarna store: Supabase schema v2 (27 Nov 2026). Run once in Supabase → SQL Editor on an EMPTY project.
-- Security model (Row Level Security everywhere):
--   • visitors (anon key) READ: active products, categories, banners, zones, active coupons, public settings
--   • visitors WRITE nothing directly: orders only through place_order(), tracking only through track_order()
--   • staff = Supabase Auth users whose e-mail is in `staff` (active); each write needs the matching ticked ability (D-27)
--   • secrets never go in `settings` (it is public): a trigger strips adminPin / staff from it
--   • sign-ups must be OFF (Authentication → Sign In / Providers): the owner adds staff logins by hand

-- permission helpers live in a schema the API does not expose (Security Advisor)
create schema if not exists private;
grant usage on schema private to anon, authenticated;

create table if not exists staff (
  email text primary key check (email = lower(email)),
  name text not null,
  perms text[] not null default '{}',
  owner boolean not null default false,
  active boolean not null default true,
  created_at timestamptz default now()
);
create or replace function private.is_staff() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from staff where email = lower(auth.jwt()->>'email') and active) $$;
create or replace function private.has_perm(p text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from staff where email = lower(auth.jwt()->>'email') and active and (owner or p = any(perms))) $$;
create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from staff where email = lower(auth.jwt()->>'email') and active and owner) $$;

create table if not exists products   (id text primary key, data jsonb not null, updated_at timestamptz default now());
create table if not exists categories (id text primary key, data jsonb not null);
create table if not exists banners    (id text primary key, data jsonb not null);
create table if not exists zones      (id text primary key, data jsonb not null);
create table if not exists coupons    (code text primary key, data jsonb not null);
create table if not exists settings   (id int primary key default 1 check (id = 1), data jsonb not null default '{}');
create table if not exists orders (
  id text primary key, number text unique not null, created_at timestamptz default now(),
  status text not null default 'new', phone_key text not null, slot_key text, data jsonb not null,
  history jsonb default '[]', staff_note text,
  idem text unique  -- one-time checkout key (D-43 #11)
);
create index if not exists orders_created on orders (created_at desc);
create index if not exists orders_slot on orders (slot_key) where status <> 'cancelled';
create sequence if not exists order_seq start 1001;
create table if not exists activity_log (id bigserial primary key, at timestamptz default now(), who text default lower(auth.jwt()->>'email'), action text, detail text);

-- settings is readable by everyone: never let secrets in
create or replace function private.strip_secrets() returns trigger language plpgsql set search_path = public as $$
begin new.data := new.data - 'adminPin' - 'staff'; return new; end $$;
create trigger settings_no_secrets before insert or update on settings for each row execute function private.strip_secrets();

alter table staff enable row level security;
alter table products enable row level security;
alter table categories enable row level security;
alter table banners enable row level security;
alter table zones enable row level security;
alter table coupons enable row level security;
alter table settings enable row level security;
alter table orders enable row level security;
alter table activity_log enable row level security;

-- public reads
create policy "read active products" on products for select using (coalesce((data->>'active')::boolean, true) or private.is_staff());
create policy "read categories" on categories for select using (true);
create policy "read banners" on banners for select using (true);
create policy "read zones" on zones for select using (true);
create policy "read active coupons" on coupons for select using (coalesce((data->>'active')::boolean, true) or private.is_staff());
create policy "read settings" on settings for select using (true);
-- staff writes, one ability each
create policy "edit products" on products for all using (private.has_perm('products.edit')) with check (private.has_perm('products.edit'));
create policy "edit categories" on categories for all using (private.has_perm('categories.edit')) with check (private.has_perm('categories.edit'));
create policy "edit banners" on banners for all using (private.has_perm('marketing.edit')) with check (private.has_perm('marketing.edit'));
create policy "edit coupons" on coupons for all using (private.has_perm('marketing.edit')) with check (private.has_perm('marketing.edit'));
create policy "edit zones" on zones for all using (private.has_perm('delivery.edit')) with check (private.has_perm('delivery.edit'));
create policy "edit settings" on settings for all using (private.has_perm('settings.edit') or private.has_perm('content.edit') or private.has_perm('payments.edit'))
  with check (private.has_perm('settings.edit') or private.has_perm('content.edit') or private.has_perm('payments.edit'));
create policy "see orders" on orders for select using (private.has_perm('orders.view'));
create policy "move orders" on orders for update using (private.has_perm('orders.status')) with check (private.has_perm('orders.status'));
create policy "see log" on activity_log for select using (private.has_perm('log.view'));
create policy "write log" on activity_log for insert with check (private.is_staff());
create policy "see own staff row" on staff for select using (email = lower(auth.jwt()->>'email') or private.has_perm('staff.manage'));
create policy "manage staff" on staff for all using (private.has_perm('staff.manage')) with check (private.has_perm('staff.manage') and (not owner or private.is_owner()));

-- Place an order. Prices, stock, delivery fee, coupon and slot capacity are all re-checked HERE,
-- so a customer can't change prices in their browser.
create or replace function place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s jsonb; z jsonb; c jsonb; p jsonb; v jsonb; l jsonb;
  lines jsonb := '[]'; subtotal numeric := 0; discount numeric := 0; delivery numeric := 0; total numeric; vat numeric;
  qty int; price numeric; free_del boolean := false; n bigint; oid text; onum text; result jsonb; used int;
  lat float8; lng float8; slat float8; slng float8; km float8; radius numeric;
begin
  -- same checkout sent twice (double click / slow network): return the first order (D-43 #11)
  if payload->>'idem' is not null then
    select data into result from orders where idem = payload->>'idem';
    if result is not null then return result; end if;
  end if;
  select data into s from settings where id = 1;
  if coalesce((s->>'storeOpen')::boolean, true) = false then raise exception 'STORE_CLOSED'; end if;
  if coalesce(length(payload#>>'{customer,name}'), 0) < 2 then raise exception 'BAD_NAME'; end if;
  -- phone arrives as +<country><number>; UAE numbers must be mobiles (+9715XXXXXXXX)
  if payload#>>'{customer,phone}' !~ '^\+[0-9]{8,15}$' or (payload#>>'{customer,phone}' like '+971%' and payload#>>'{customer,phone}' !~ '^\+9715[0-9]{8}$') then raise exception 'BAD_PHONE'; end if;

  for l in select * from jsonb_array_elements(payload->'lines') loop
    qty := (l->>'qty')::int;
    if qty is null or qty < 1 or qty > 99 then raise exception 'BAD_QTY'; end if;
    select data into p from products where id = l->>'id' for update;
    if p is null or coalesce((p->>'active')::boolean, true) = false then raise exception 'ITEM_GONE:%', l->>'id'; end if;
    if (p->>'stock')::int < qty then raise exception 'NO_STOCK:%', l->>'id'; end if;
    v := null;
    if l->>'variant' is not null then
      select x into v from jsonb_array_elements(p->'variants') x where x->>'id' = l->>'variant';
      if v is null then raise exception 'ITEM_GONE:%', l->>'id'; end if;
    end if;
    price := coalesce((v->>'price')::numeric, (p->>'price')::numeric);
    subtotal := subtotal + price * qty;
    lines := lines || jsonb_build_object('id', l->>'id', 'variant', l->>'variant', 'name', p->'name', 'vlabel', v->'label', 'qty', qty, 'price', price);
    update products set data = jsonb_set(jsonb_set(data, '{stock}', to_jsonb((p->>'stock')::int - qty)), '{sold}', to_jsonb(coalesce((p->>'sold')::int, 0) + qty)), updated_at = now() where id = l->>'id';
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'EMPTY_CART'; end if;

  if payload->>'method' = 'delivery' then
    select data into z from zones where id = payload#>>'{address,zone}';
    if z is null or coalesce((z->>'active')::boolean, true) = false then raise exception 'BAD_ZONE'; end if;
    if subtotal < coalesce((z->>'minOrder')::numeric, 0) then raise exception 'MIN_ORDER'; end if;
    -- delivery circle around the shop (D-47): the pinned door must be inside it
    radius := coalesce((s->>'deliveryRadiusKm')::numeric, 2.5);
    if radius > 0 then
      lat := (payload#>>'{address,lat}')::float8; lng := (payload#>>'{address,lng}')::float8;
      if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 then raise exception 'NEED_LOCATION'; end if;
      slat := coalesce((s->>'shopLat')::float8, 25.2619552); slng := coalesce((s->>'shopLng')::float8, 55.5870278);
      km := 2 * 6371 * asin(sqrt(power(sin(radians(lat - slat) / 2), 2) + cos(radians(slat)) * cos(radians(lat)) * power(sin(radians(lng - slng) / 2), 2)));
      if km > radius then raise exception 'TOO_FAR:%', round(km::numeric, 1); end if;
      payload := jsonb_set(payload, '{address,km}', to_jsonb(round(km::numeric, 2)));
    end if;
  end if;

  if payload->>'coupon' is not null then
    select data into c from coupons where code = payload->>'coupon' and coalesce((data->>'active')::boolean, true);
    if c is not null and subtotal >= coalesce((c->>'minSubtotal')::numeric, 0) then
      if c->>'type' = 'percent' then discount := round(subtotal * (c->>'value')::numeric / 100, 2);
      elsif c->>'type' = 'fixed' then discount := least((c->>'value')::numeric, subtotal);
      elsif c->>'type' = 'freeDelivery' then free_del := true; end if;
    end if;
  end if;
  if z is not null and not free_del and subtotal < (z->>'freeOver')::numeric then delivery := (z->>'fee')::numeric; end if;

  if payload#>>'{slot,key}' is not null then
    perform pg_advisory_xact_lock(hashtext(payload#>>'{slot,key}'));
    select count(*) into used from orders where slot_key = payload#>>'{slot,key}' and status <> 'cancelled';
    if used >= coalesce((s->>'slotCapacity')::int, 8) then raise exception 'SLOT_FULL'; end if;
  end if;

  total := round(subtotal - discount + delivery, 2);
  -- VAT only when the store has a TRN (D-36)
  vat := case when coalesce(s->>'trn', '') <> '' then round(total - total / (1 + coalesce((s->>'vatRate')::numeric, 5) / 100), 2) else 0 end;
  n := nextval('order_seq'); oid := 'o' || n; onum := 'MS-' || n;
  result := payload || jsonb_build_object('id', oid, 'number', onum, 'lines', lines, 'subtotal', round(subtotal, 2), 'discount', discount,
    'delivery', delivery, 'total', total, 'vat', vat, 'status', 'new', 'createdAt', (extract(epoch from now()) * 1000)::bigint,
    'history', jsonb_build_array(jsonb_build_object('status', 'new', 'at', (extract(epoch from now()) * 1000)::bigint)));
  insert into orders (id, number, status, phone_key, slot_key, data, history, idem)
    values (oid, onum, 'new', right(regexp_replace(payload#>>'{customer,phone}', '\D', '', 'g'), 9), payload#>>'{slot,key}', result, result->'history', payload->>'idem');
  return result;
end $$;

-- Automatic order statuses (same rules as src/js/automation.js). Runs every minute via pg_cron.
create or replace function auto_advance_orders() returns int language plpgsql security definer set search_path = public as $$
declare s jsonb; o record; st timestamptz; en timestamptz; nowt timestamptz := now(); target text; n int := 0; pickup boolean;
  conf_m int; prep_m int; done_m int; pick_m int; flow text[]; ms bigint;
begin
  select data into s from settings where id = 1;
  if coalesce((s->>'autoStatus')::boolean, true) = false then return 0; end if;
  conf_m := coalesce((s->>'autoConfirmMins')::int, 3); prep_m := coalesce((s->>'prepLeadMins')::int, 60);
  done_m := coalesce((s->>'completeAfterMins')::int, 30); pick_m := coalesce((s->>'pickupCompleteMins')::int, 180);
  for o in select * from orders where status not in ('done', 'cancelled') for update skip locked loop
    pickup := o.data->>'method' = 'pickup';
    st := to_timestamp(coalesce((o.data#>>'{slot,start}')::bigint, (extract(epoch from o.created_at) * 1000)::bigint + 3600000) / 1000.0);
    en := to_timestamp(coalesce((o.data#>>'{slot,end}')::bigint, (extract(epoch from st) * 1000)::bigint + 7200000) / 1000.0);
    target := o.status;
    if nowt >= o.created_at + make_interval(mins => conf_m) then target := 'confirmed'; end if;
    if nowt >= greatest(o.created_at + make_interval(mins => conf_m), st - make_interval(mins => prep_m)) then target := 'preparing'; end if;
    if nowt >= st then target := case when pickup then 'ready' else 'out' end; end if;
    if nowt >= en + make_interval(mins => case when pickup then pick_m else done_m end) then target := 'done'; end if;
    flow := case when pickup then array['new','confirmed','preparing','ready','done'] else array['new','confirmed','preparing','out','done'] end;
    if array_position(flow, target) > array_position(flow, o.status) then
      ms := (extract(epoch from nowt) * 1000)::bigint;
      update orders set status = target,
        history = history || jsonb_build_array(jsonb_build_object('status', target, 'at', ms, 'note', 'auto')),
        data = jsonb_set(jsonb_set(data, '{status}', to_jsonb(target)), '{history}', history || jsonb_build_array(jsonb_build_object('status', target, 'at', ms, 'note', 'auto')))
      where id = o.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
-- every minute (pg_cron)
create extension if not exists pg_cron;
select cron.schedule('masaarna-auto-status', '* * * * *', 'select public.auto_advance_orders()');

-- Customer order tracking: number + mobile must both match. Returns status info only.
create or replace function track_order(p_number text, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select data || jsonb_build_object('status', status, 'history', history)
  from orders where lower(number) = lower(p_number) and phone_key = right(regexp_replace(p_phone, '\D', '', 'g'), 9) limit 1
$$;

-- who may call what (Postgres lets everyone run functions unless revoked)
revoke execute on function auto_advance_orders() from public, anon, authenticated;
revoke execute on function private.strip_secrets() from public, anon, authenticated;
grant execute on function place_order(jsonb) to anon, authenticated;
grant execute on function track_order(text, text) to anon, authenticated;
revoke all on sequence order_seq from anon, authenticated;

-- After running: Authentication → Users → Add user (the owner's e-mail + a strong password), then:
--   insert into staff (email, name, owner) values ('owner@example.com', 'Owner', true);
