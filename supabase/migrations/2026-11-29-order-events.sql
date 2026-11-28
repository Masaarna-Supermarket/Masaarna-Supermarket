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
