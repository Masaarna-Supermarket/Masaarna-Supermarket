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
