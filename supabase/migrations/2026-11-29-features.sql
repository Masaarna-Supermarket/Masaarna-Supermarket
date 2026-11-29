-- Features & filters (D-54): product features (brand, origin, dietary, colour …) defined once,
-- picked from dropdowns in the product form, used as shop filters. One row per feature.
create table if not exists features (id text primary key, data jsonb not null);
alter table features enable row level security;
drop policy if exists "read features" on features;
create policy "read features" on features for select using (true);
drop policy if exists "edit features" on features;
create policy "edit features" on features for all using (private.has_perm('categories.edit')) with check (private.has_perm('categories.edit'));
grant select on features to anon, authenticated;
grant insert, update, delete on features to authenticated;

-- backups include features (snapshot + restore)
create or replace function private.snapshot() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', 1, 'at', (extract(epoch from now()) * 1000)::bigint,
    'products',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from products), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from categories), '[]'),
    'features',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from features), '[]'),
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
  if 'products' = any(p_tables) then delete from products; insert into products (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'products') x; end if;
  if 'categories' = any(p_tables) then delete from categories; insert into categories (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'categories') x; end if;
  if 'features' = any(p_tables) and d ? 'features' then delete from features; insert into features (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'features') x; end if;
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
