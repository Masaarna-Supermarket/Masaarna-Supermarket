-- D-47: delivery only inside a circle around the shop (default 2.5 km). Recreates place_order with the check.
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

grant execute on function place_order(jsonb) to anon, authenticated;
