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
