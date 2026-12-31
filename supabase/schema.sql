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

-- ===== v1.6: event-based statuses, driver link, payments (D-49) =====
-- D-49: order statuses move on real events, no staff clicks.
--   Phenix invoice number saved (or "entered in Phenix") → Preparing
--   Driver taps "Picked up" (secret link)                 → Out for delivery
--   Delivered + paid (cash by driver, card by gateway)    → Completed      (pickup: paid → Completed)
--   Timers (auto_advance_orders) stay as a backup unless settings.autoMode = 'events'.
alter table orders add column if not exists driver_token text default replace(gen_random_uuid()::text, '-', '');
update orders set driver_token = replace(gen_random_uuid()::text, '-', '') where driver_token is null;

create or replace function private.order_target(d jsonb, cur text) returns text language plpgsql immutable as $$
declare
  pickup boolean := d->>'method' = 'pickup';
  paid boolean := jsonb_typeof(d->'paid') = 'object';
  flow text[]; t text := cur;
begin
  if cur in ('done', 'cancelled') then return cur; end if;
  flow := case when pickup then array['new','confirmed','preparing','ready','done'] else array['new','confirmed','preparing','out','done'] end;
  if coalesce(d->>'phenixInvoice', '') <> '' or coalesce((d->>'inPhenix')::boolean, false) then t := 'preparing'; end if;
  if not pickup and d->>'pickedAt' is not null then t := 'out'; end if;
  if not pickup and d->>'deliveredAt' is not null and paid then t := 'done'; end if;
  if pickup and paid then t := 'done'; end if;
  if array_position(flow, t) > array_position(flow, cur) then return t; end if;
  return cur;
end $$;

create or replace function private.orders_events() returns trigger language plpgsql as $$
declare t text; ms bigint := (extract(epoch from now()) * 1000)::bigint; note text;
begin
  t := private.order_target(new.data, new.status);
  if t <> new.status then
    note := case t when 'preparing' then 'auto: in Phenix' || coalesce(' #' || nullif(new.data->>'phenixInvoice', ''), '')
                   when 'out' then 'auto: driver picked up' when 'done' then 'auto: delivered & paid' else 'auto' end;
    new.status := t;
    new.history := coalesce(new.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', t, 'at', ms, 'note', note));
    new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(t)), '{history}', new.history);
  end if;
  return new;
end $$;
drop trigger if exists orders_events on orders;
create trigger orders_events before update on orders for each row execute function private.orders_events();

-- Driver link: /driver/?o=<id>&t=<token> (no login). Shows only what the driver needs.
create or replace function driver_order(p_id text, p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'number', number, 'status', status, 'method', data->'method',
    'customer', jsonb_build_object('name', data#>>'{customer,name}', 'phone', data#>>'{customer,phone}'),
    'address', data->'address', 'slot', data->'slot', 'lines', data->'lines', 'total', data->'total', 'payment', data->'payment',
    'paid', data->'paid', 'pickedAt', data->'pickedAt', 'deliveredAt', data->'deliveredAt', 'lang', data->'lang')
  from orders where id = p_id and driver_token = p_token and length(p_token) >= 20
$$;

create or replace function driver_action(p_id text, p_token text, p_action text, p_cash numeric default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; d jsonb; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  select * into o from orders where id = p_id and driver_token = p_token and length(p_token) >= 20 for update;
  if o.id is null then raise exception 'BAD_LINK'; end if;
  if o.status in ('cancelled', 'done') then raise exception 'ORDER_CLOSED'; end if;
  d := o.data;
  if p_action = 'picked' then
    d := jsonb_set(d, '{pickedAt}', to_jsonb(ms));
  elsif p_action = 'delivered' then
    if d->>'pickedAt' is null then d := jsonb_set(d, '{pickedAt}', to_jsonb(ms)); end if;
    d := jsonb_set(d, '{deliveredAt}', to_jsonb(ms));
    if p_cash is not null and jsonb_typeof(d->'paid') is distinct from 'object' then
      d := jsonb_set(d, '{paid}', jsonb_build_object('at', ms, 'by', 'cash', 'amount', p_cash));
    end if;
  else raise exception 'BAD_ACTION'; end if;
  update orders set data = d where id = p_id;
  return driver_order(p_id, p_token);
end $$;

-- Payment confirmed by a gateway (called only by the server function with the secret key)
create or replace function mark_paid(p_id text, p_by text, p_ref text, p_amount numeric) returns boolean
language plpgsql security definer set search_path = public as $$
declare ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  update orders set data = jsonb_set(data, '{paid}', jsonb_build_object('at', ms, 'by', p_by, 'ref', p_ref, 'amount', p_amount))
  where id = p_id and jsonb_typeof(data->'paid') is distinct from 'object';
  return found;
end $$;

-- timers as backup: with autoMode = 'events' only New → Confirmed is timed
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
    if coalesce(s->>'autoMode', 'both') <> 'events' then
      if nowt >= greatest(o.created_at + make_interval(mins => conf_m), st - make_interval(mins => prep_m)) then target := 'preparing'; end if;
      if nowt >= st then target := case when pickup then 'ready' else 'out' end; end if;
      if nowt >= en + make_interval(mins => case when pickup then pick_m else done_m end) then target := 'done'; end if;
    end if;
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

revoke execute on function auto_advance_orders() from public, anon, authenticated;
revoke execute on function mark_paid(text, text, text, numeric) from public, anon, authenticated;
grant execute on function driver_order(text, text) to anon, authenticated;
grant execute on function driver_action(text, text, text, numeric) to anon, authenticated;

-- ===== v1.9 (29 Nov 2026): features table (D-54) and settings scope (D-55). Same as the migrations of that day. =====
create table if not exists features (id text primary key, data jsonb not null);
alter table features enable row level security;
drop policy if exists "read features" on features;
create policy "read features" on features for select using (true);
drop policy if exists "edit features" on features;
create policy "edit features" on features for all using (private.has_perm('categories.edit')) with check (private.has_perm('categories.edit'));
grant select on features to anon, authenticated;
grant insert, update, delete on features to authenticated;
-- Settings are one row; each ability may only change its own part (D-55):
--   Edit settings → everything ·  Edit pages → pages ·  Edit payments → payments
--   Edit marketing → home collections + On sale page look (offers)
-- Before this, marketing staff could not save collections at all, and page / payment staff could change any setting.
drop policy if exists "edit settings" on settings;
create policy "edit settings" on settings for all
  using (private.has_perm('settings.edit') or private.has_perm('content.edit') or private.has_perm('payments.edit') or private.has_perm('marketing.edit'))
  with check (private.has_perm('settings.edit') or private.has_perm('content.edit') or private.has_perm('payments.edit') or private.has_perm('marketing.edit'));

create or replace function private.settings_scope() returns trigger language plpgsql set search_path = public as $$
declare parts text[] := array['pages', 'payments', 'collections', 'offers'];
begin
  -- only signed-in staff are limited here (owner / Edit settings / server jobs pass)
  if current_user <> 'authenticated' or private.has_perm('settings.edit') then return new; end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from settings where id = new.id) then return new; end if; -- upsert: the UPDATE part is checked below
    raise exception 'SETTINGS_NOT_ALLOWED';
  end if;
  if (new.data - parts) is distinct from (old.data - parts) then raise exception 'SETTINGS_NOT_ALLOWED'; end if;
  if new.data->'pages' is distinct from old.data->'pages' and not private.has_perm('content.edit') then raise exception 'SETTINGS_NOT_ALLOWED'; end if;
  if new.data->'payments' is distinct from old.data->'payments' and not private.has_perm('payments.edit') then raise exception 'SETTINGS_NOT_ALLOWED'; end if;
  if (new.data->'collections' is distinct from old.data->'collections' or new.data->'offers' is distinct from old.data->'offers') and not private.has_perm('marketing.edit') then raise exception 'SETTINGS_NOT_ALLOWED'; end if;
  return new;
end $$;
drop trigger if exists settings_scope on settings;
create trigger settings_scope before insert or update on settings for each row execute function private.settings_scope();

-- ===== D-56 (29 Nov 2026): promotions + admin-only expiry. Same as migrations/2026-11-29-promos-expiry.sql =====
-- Promotions + admin-only expiry tracking (D-56)
-- 1) batches: production / expiry per product batch. STAFF ONLY: customers can never read it (not even through the API).
create table if not exists batches (id text primary key, data jsonb not null);
alter table batches enable row level security;
drop policy if exists "staff read batches" on batches;
create policy "staff read batches" on batches for select using (private.is_staff());
drop policy if exists "edit batches" on batches;
create policy "edit batches" on batches for all using (private.has_perm('products.edit')) with check (private.has_perm('products.edit'));
revoke all on batches from anon; grant select, insert, update, delete on batches to authenticated;

-- 2) staff-only settings (expiry warning days + discount steps). Not in the public settings row.
create table if not exists staff_config (id text primary key, data jsonb not null);
alter table staff_config enable row level security;
drop policy if exists "staff read config" on staff_config;
create policy "staff read config" on staff_config for select using (private.is_staff());
drop policy if exists "edit config" on staff_config;
create policy "edit config" on staff_config for all using (private.has_perm('products.edit') or private.has_perm('marketing.edit')) with check (private.has_perm('products.edit') or private.has_perm('marketing.edit'));
revoke all on staff_config from anon; grant select, insert, update, delete on staff_config to authenticated;

-- 3) offers end by themselves: data.offer = { until (ms), floor (stock level where the offer stops), restore {price, oldPrice, variants} }
create or replace function private.offer_back(d jsonb) returns jsonb language sql immutable as $$
  select case when d->'offer'->'restore' is null then
      case when jsonb_typeof(d->'oldPrice') = 'number' and coalesce(jsonb_array_length(d->'variants'), 0) = 0 then (d - 'offer') || jsonb_build_object('price', d->'oldPrice', 'oldPrice', 'null'::jsonb) else d - 'offer' end
    else (d - 'offer') || jsonb_build_object('price', d->'offer'->'restore'->'price', 'oldPrice', coalesce(d->'offer'->'restore'->'oldPrice', 'null'::jsonb),
      'variants', coalesce(d->'offer'->'restore'->'variants', '[]'::jsonb)) end;
$$;
-- when stock falls to the offer's floor (the discounted quantity is sold), the price goes back at once
create or replace function private.offer_floor() returns trigger language plpgsql set search_path = public as $$
begin
  if new.data->'offer' ? 'floor' and coalesce((new.data->>'stock')::int, 0) <= (new.data->'offer'->>'floor')::int then
    new.data := private.offer_back(new.data);
  end if;
  return new;
end $$;
drop trigger if exists products_offer_floor on products;
create trigger products_offer_floor before update on products for each row execute function private.offer_floor();
-- offers past their end time: run every 5 minutes
create or replace function private.end_due_offers() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update products set data = private.offer_back(data), updated_at = now()
    where data->'offer' ? 'until' and (data->'offer'->>'until')::bigint <= (extract(epoch from now()) * 1000)::bigint;
  get diagnostics n = row_count; return n;
end $$;
revoke execute on function private.end_due_offers() from public, anon, authenticated;
select cron.unschedule('masaarna-end-offers') where exists (select 1 from cron.job where jobname = 'masaarna-end-offers');
select cron.schedule('masaarna-end-offers', '*/5 * * * *', 'select private.end_due_offers()');

-- backups include the new tables
create or replace function private.snapshot() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', 1, 'at', (extract(epoch from now()) * 1000)::bigint,
    'products',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from products), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from categories), '[]'),
    'features',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from features), '[]'),
    'batches',    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from batches), '[]'),
    'staff_config', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from staff_config), '[]'),
    'banners',    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from banners), '[]'),
    'zones',      coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from zones), '[]'),
    'coupons',    coalesce((select jsonb_agg(jsonb_build_object('code', code, 'data', data)) from coupons), '[]'),
    'settings',   coalesce((select data from settings where id = 1), '{}'),
    'staff',      coalesce((select jsonb_agg(jsonb_build_object('email', email, 'name', name, 'perms', perms, 'owner', owner, 'active', active)) from staff), '[]'),
    'orders',     coalesce((select jsonb_agg(jsonb_build_object('id', id, 'number', number, 'created_at', created_at, 'status', status, 'phone_key', phone_key, 'slot_key', slot_key, 'data', data, 'history', history, 'staff_note', staff_note)) from orders), '[]'));
$$;
revoke execute on function private.snapshot() from public, anon, authenticated;

create or replace function restore_backup(p_id bigint, p_tables text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; safety bigint;
begin
  if not private.is_owner() then raise exception 'OWNER_ONLY'; end if;
  select data into d from backups where id = p_id; if d is null then raise exception 'NO_BACKUP'; end if;
  safety := private.make_backup('pre-restore');
  if 'products' = any(p_tables) then
    alter table products disable trigger products_offer_floor;
    delete from products; insert into products (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'products') x;
    alter table products enable trigger products_offer_floor;
  end if;
  if 'categories' = any(p_tables) then delete from categories; insert into categories (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'categories') x; end if;
  if 'features' = any(p_tables) and d ? 'features' then delete from features; insert into features (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'features') x; end if;
  if 'batches' = any(p_tables) and d ? 'batches' then
    delete from batches; insert into batches (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'batches') x;
    delete from staff_config; insert into staff_config (id, data) select x->>'id', x->'data' from jsonb_array_elements(coalesce(d->'staff_config', '[]')) x;
  end if;
  if 'banners' = any(p_tables) then delete from banners; insert into banners (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'banners') x; end if;
  if 'zones' = any(p_tables) then delete from zones; insert into zones (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'zones') x; end if;
  if 'coupons' = any(p_tables) then delete from coupons; insert into coupons (code, data) select x->>'code', x->'data' from jsonb_array_elements(d->'coupons') x; end if;
  if 'settings' = any(p_tables) then update settings set data = d->'settings' where id = 1; end if;
  if 'orders' = any(p_tables) then
    alter table orders disable trigger orders_events;
    delete from orders;
    insert into orders (id, number, created_at, status, phone_key, slot_key, data, history, staff_note)
      select x->>'id', x->>'number', (x->>'created_at')::timestamptz, x->>'status', x->>'phone_key', x->>'slot_key', x->'data', x->'history', x->>'staff_note' from jsonb_array_elements(d->'orders') x;
    alter table orders enable trigger orders_events;
  end if;
  insert into activity_log (action, detail) values ('backup.restore', 'backup ' || p_id || ': ' || array_to_string(p_tables, ', ') || ' (safety copy ' || safety || ')');
  return jsonb_build_object('restored', p_tables, 'safety', safety);
end $$;
-- D-60 (1 Jan 2027): new-order notifications, Completed needs the Phenix invoice number, cancelled orders give stock back,
-- website orders without a map pin (or outside the circle) are saved with a mark instead of being WhatsApp-only.
-- Coupons never count products that are on offer, and may have a last day. Flyer lines that are not shop products can be ordered at the flyer price.
-- Run once in Supabase → SQL Editor. Safe to run again. Adds things only; no order, product or setting is changed or deleted.
begin;
create extension if not exists pg_net;

-- phones and computers that asked for notifications. Only the server function reads these (no policies = no access from outside).
create table if not exists push_subs (endpoint text primary key, p256dh text not null, auth text not null, email text not null references staff(email) on delete cascade on update cascade, lang text not null default 'ar', created_at timestamptz default now());
create table if not exists push_config (id int primary key check (id = 1), public_key text, private_key text, hook text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
insert into push_config (id) values (1) on conflict do nothing;
alter table push_subs enable row level security; alter table push_config enable row level security;
revoke all on push_subs, push_config from anon, authenticated;
grant all on push_subs, push_config to service_role;

create or replace function private.alert_order(p_id text, p_again boolean) returns void language plpgsql security definer set search_path = public as $$
declare h text;
begin
  select hook into h from push_config where id = 1;
  perform net.http_post(url := 'https://ekvoiwdrfomvlvljowdr.supabase.co/functions/v1/order-alert',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_YuwRdi1OyhcYKHbyW0Hftw_eL72hSTE', 'x-hook', h), body := jsonb_build_object('action', 'order', 'id', p_id, 'again', p_again));
exception when others then null; -- a notification problem must never stop an order
end $$;
revoke execute on function private.alert_order(text, boolean) from public, anon, authenticated;
create or replace function private.orders_alert() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status = 'new' and new.created_at > now() - interval '10 minutes' then perform private.alert_order(new.id, false); end if; return new; end $$;
drop trigger if exists orders_alert on orders;
create trigger orders_alert after insert on orders for each row execute function private.orders_alert();
-- still New after 5, 10 and 15 minutes: remind again
select cron.schedule('masaarna-order-remind', '* * * * *', $c$ select private.alert_order(id, true) from public.orders where status = 'new' and floor(extract(epoch from now() - created_at) / 60)::int in (5, 10, 15) $c$);

-- Completed always needs the Phenix invoice number
create or replace function private.order_target(d jsonb, cur text) returns text language plpgsql immutable as $$
declare
  pickup boolean := d->>'method' = 'pickup';
  paid boolean := jsonb_typeof(d->'paid') = 'object';
  inv boolean := coalesce(d->>'phenixInvoice', '') <> '';
  flow text[]; t text := cur;
begin
  if cur in ('done', 'cancelled') then return cur; end if;
  flow := case when pickup then array['new','confirmed','preparing','ready','done'] else array['new','confirmed','preparing','out','done'] end;
  if coalesce(d->>'phenixInvoice', '') <> '' or coalesce((d->>'inPhenix')::boolean, false) then t := 'preparing'; end if;
  if not pickup and d->>'pickedAt' is not null then t := 'out'; end if;
  if not pickup and d->>'deliveredAt' is not null and paid and inv then t := 'done'; end if;
  if pickup and paid and inv then t := 'done'; end if;
  if array_position(flow, t) > array_position(flow, cur) then return t; end if;
  return cur;
end $$;
create or replace function private.orders_events() returns trigger language plpgsql security definer set search_path = public as $$
declare t text; ms bigint := (extract(epoch from now()) * 1000)::bigint; note text; l record;
begin
  if new.status = 'done' and old.status <> 'done' and coalesce(new.data->>'phenixInvoice', '') = '' then
    new.status := old.status; new.history := old.history; new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(old.status)), '{history}', coalesce(old.history, '[]'::jsonb));
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then raise exception 'ORDER_CANCELLED'; end if; -- its stock went back already
  t := private.order_target(new.data, new.status);
  if t <> new.status then
    note := case t when 'preparing' then 'auto: in Phenix' || coalesce(' #' || nullif(new.data->>'phenixInvoice', ''), '')
                   when 'out' then 'auto: driver picked up' when 'done' then 'auto: delivered & paid' else 'auto' end;
    new.status := t;
    new.history := coalesce(new.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', t, 'at', ms, 'note', note));
    new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(t)), '{history}', new.history);
  end if;
  -- cancelled: every item that was not marked "not available" goes back on the shelf, once
  if new.status = 'cancelled' and old.status <> 'cancelled' and coalesce((new.data->>'restocked')::boolean, false) = false then
    for l in select x->>'id' as id, sum((x->>'qty')::int) as q from jsonb_array_elements(new.data->'lines') x where coalesce((x->>'missing')::boolean, false) = false group by 1 loop
      update products set data = jsonb_set(data, '{stock}', to_jsonb(coalesce((data->>'stock')::int, 0) + l.q::int)), updated_at = now() where id = l.id;
    end loop;
    new.data := jsonb_set(new.data, '{restocked}', 'true');
  end if;
  return new;
end $$;

-- is a product on offer now? (loose items keep the old price per kilo)
create or replace function private.on_offer(p jsonb) returns boolean language sql immutable as $$
  select coalesce((p->>'oldPrice')::numeric, 0) > coalesce((select case when coalesce((x->>'uq')::numeric, 0) > 0 then (x->>'price')::numeric / (x->>'uq')::numeric else (x->>'price')::numeric end
    from jsonb_array_elements(case when jsonb_typeof(p->'variants') = 'array' then p->'variants' else '[]'::jsonb end) x order by (coalesce((x->>'uq')::numeric, 0) = 1) desc limit 1), (p->>'price')::numeric, 0) + 0.004 $$;

create or replace function place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s jsonb; z jsonb; c jsonb; p jsonb; v jsonb; l jsonb;
  lines jsonb := '[]'; subtotal numeric := 0; discount numeric := 0; delivery numeric := 0; total numeric; vat numeric;
  qty int; price numeric; free_del boolean := false; n bigint; oid text; onum text; result jsonb; used int;
  fl jsonb; fi jsonb; eligible numeric := 0;
  lat float8; lng float8; slat float8; slng float8; km float8; radius numeric;
begin
  -- same checkout sent twice (double click / slow network): return the first order (D-43 #11)
  if payload->>'idem' is not null then
    select data into result from orders where idem = payload->>'idem';
    if result is not null then return result; end if;
  end if;
  payload := payload - 'check' - 'paid' - 'phenixInvoice' - 'inPhenix' - 'pickedAt' - 'deliveredAt'; -- only staff and this function set these
  select data into s from settings where id = 1;
  if coalesce((s->>'storeOpen')::boolean, true) = false then raise exception 'STORE_CLOSED'; end if;
  if coalesce(length(payload#>>'{customer,name}'), 0) < 2 then raise exception 'BAD_NAME'; end if;
  -- phone arrives as +<country><number>; UAE numbers must be mobiles (+9715XXXXXXXX)
  if payload#>>'{customer,phone}' !~ '^\+[0-9]{8,15}$' or (payload#>>'{customer,phone}' like '+971%' and payload#>>'{customer,phone}' !~ '^\+9715[0-9]{8}$') then raise exception 'BAD_PHONE'; end if;

  for l in select * from jsonb_array_elements(payload->'lines') loop
    qty := (l->>'qty')::int;
    if qty is null or qty < 1 or qty > 99 then raise exception 'BAD_QTY'; end if;
    -- a line of the weekly flyer that is not a shop product: name and price come from the published flyer, never from the browser
    if l->>'id' like 'flyer:%' then
      fl := s#>'{offers,flyer}'; fi := null;
      if coalesce((fl->>'on')::boolean, false) and coalesce((fl->>'until')::numeric, 0) > extract(epoch from now()) * 1000 then
        select x into fi from jsonb_array_elements(fl->'items') x where 'flyer:' || (x->>'id') = l->>'id' limit 1;
      end if;
      if fi is null or coalesce((fi->>'price')::numeric, 0) <= 0 then raise exception 'ITEM_GONE:%', l->>'id'; end if;
      subtotal := subtotal + (fi->>'price')::numeric * qty;
      lines := lines || jsonb_build_object('id', l->>'id', 'variant', null, 'name', fi->'name', 'vlabel', fi->'unit', 'qty', qty, 'price', (fi->>'price')::numeric);
      continue;
    end if;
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
    if not private.on_offer(p) then eligible := eligible + price * qty; end if;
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
      -- the website may send an order without a map pin, or from outside the circle: it is saved with a mark and staff confirm by phone (D-60)
      if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 then
        if payload->>'source' is distinct from 'website' then raise exception 'NEED_LOCATION'; end if;
        payload := jsonb_set(payload, '{check}', '"location"');
      else
      slat := coalesce((s->>'shopLat')::float8, 25.2619552); slng := coalesce((s->>'shopLng')::float8, 55.5870278);
      km := 2 * 6371 * asin(sqrt(power(sin(radians(lat - slat) / 2), 2) + cos(radians(slat)) * cos(radians(lat)) * power(sin(radians(lng - slng) / 2), 2)));
        if km > radius then
          if payload->>'source' is distinct from 'website' then raise exception 'TOO_FAR:%', round(km::numeric, 1); end if;
          payload := jsonb_set(payload, '{check}', '"far"');
        end if;
        payload := jsonb_set(payload, '{address,km}', to_jsonb(round(km::numeric, 2)));
      end if;
    end if;
  end if;

  if payload->>'coupon' is not null then
    select data into c from coupons where code = payload->>'coupon' and coalesce((data->>'active')::boolean, true);
    if c is not null and coalesce((c->>'until')::numeric, 0) > 0 and (c->>'until')::numeric < extract(epoch from now()) * 1000 then c := null; end if;
    -- products on offer do not count for a discount code (free delivery looks at the whole basket)
    if c is not null and (case when c->>'type' = 'freeDelivery' then subtotal else eligible end) >= greatest(coalesce((c->>'minSubtotal')::numeric, 0), 0.01) then
      if c->>'type' = 'percent' then discount := round(eligible * (c->>'value')::numeric / 100, 2);
      elsif c->>'type' = 'fixed' then discount := least((c->>'value')::numeric, eligible);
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
commit;
-- D-64 (1 Jan 2027): staff can open a cancelled order again, and a status chosen by staff stays as chosen.
-- Run once in Supabase → SQL Editor. Safe to run again. Replaces one function; no order, product or setting is changed.
--  · cancelled → any other status: the items are taken from the stock again. Not enough stock: the change is refused with the product id.
--  · automatic steps (Phenix number, driver link, payment) run only when one of those things changes, so they never undo a manual choice.
create or replace function private.orders_events() returns trigger language plpgsql security definer set search_path = public as $$
declare t text; ms bigint := (extract(epoch from now()) * 1000)::bigint; note text; l record; k text; moved boolean := false;
begin
  if new.status = 'done' and old.status <> 'done' and coalesce(new.data->>'phenixInvoice', '') = '' then
    new.status := old.status; new.history := old.history; new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(old.status)), '{history}', coalesce(old.history, '[]'::jsonb));
  end if;
  -- opened again: take the items from the stock once more (only when they were given back)
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    if coalesce((old.data->>'restocked')::boolean, false) then
      for l in select x->>'id' as id, sum((x->>'qty')::int)::int as q from jsonb_array_elements(new.data->'lines') x where coalesce((x->>'missing')::boolean, false) = false group by 1 order by 1 loop
        update products set data = jsonb_set(data, '{stock}', to_jsonb(coalesce((data->>'stock')::int, 0) - l.q)), updated_at = now() where id = l.id and coalesce((data->>'stock')::int, 0) >= l.q;
        if not found and exists (select 1 from products where id = l.id) then raise exception 'NO_STOCK:%', l.id; end if;
      end loop;
    end if;
    new.data := new.data - 'restocked';
  end if;
  foreach k in array array['phenixInvoice', 'inPhenix', 'pickedAt', 'deliveredAt', 'paid'] loop
    if new.data->k is distinct from old.data->k then moved := true; end if;
  end loop;
  if moved then
    t := private.order_target(new.data, new.status);
    if t <> new.status then
      note := case t when 'preparing' then 'auto: in Phenix' || coalesce(' #' || nullif(new.data->>'phenixInvoice', ''), '')
                     when 'out' then 'auto: driver picked up' when 'done' then 'auto: delivered & paid' else 'auto' end;
      new.status := t;
      new.history := coalesce(new.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', t, 'at', ms, 'note', note));
      new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(t)), '{history}', new.history);
    end if;
  end if;
  -- cancelled: every item that was not marked "not available" goes back on the shelf, once
  if new.status = 'cancelled' and old.status <> 'cancelled' and coalesce((new.data->>'restocked')::boolean, false) = false then
    for l in select x->>'id' as id, sum((x->>'qty')::int) as q from jsonb_array_elements(new.data->'lines') x where coalesce((x->>'missing')::boolean, false) = false group by 1 loop
      update products set data = jsonb_set(data, '{stock}', to_jsonb(coalesce((data->>'stock')::int, 0) + l.q::int)), updated_at = now() where id = l.id;
    end loop;
    new.data := jsonb_set(new.data, '{restocked}', 'true');
  end if;
  return new;
end $$;
