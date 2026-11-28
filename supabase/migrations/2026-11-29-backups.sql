-- D-51: restore points. Supabase Free has no automatic backups, so the shop keeps its own:
-- daily snapshot 03:00 UAE (keep 14), "Backup now" (keep 20), automatic copy before every restore.
-- Owner only. Staff logins are never restored (cannot lock the owner out). Download = off-site copy.
create table if not exists backups (id bigserial primary key, at timestamptz default now(), kind text not null, data jsonb not null, counts jsonb, bytes int);
alter table backups enable row level security;
drop policy if exists "owner reads backups" on backups;
create policy "owner reads backups" on backups for select using (private.is_owner());

create or replace function private.snapshot() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', 1, 'at', (extract(epoch from now()) * 1000)::bigint,
    'products',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from products), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from categories), '[]'),
    'banners',    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from banners), '[]'),
    'zones',      coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from zones), '[]'),
    'coupons',    coalesce((select jsonb_agg(jsonb_build_object('code', code, 'data', data)) from coupons), '[]'),
    'settings',   coalesce((select data from settings where id = 1), '{}'),
    'staff',      coalesce((select jsonb_agg(jsonb_build_object('email', email, 'name', name, 'perms', perms, 'owner', owner, 'active', active)) from staff), '[]'),
    'orders',     coalesce((select jsonb_agg(jsonb_build_object('id', id, 'number', number, 'created_at', created_at, 'status', status, 'phone_key', phone_key, 'slot_key', slot_key, 'data', data, 'history', history, 'staff_note', staff_note)) from orders), '[]'))
$$;

create or replace function private.make_backup(p_kind text) returns bigint language plpgsql security definer set search_path = public as $$
declare d jsonb := private.snapshot(); n bigint;
begin
  insert into backups (kind, data, counts, bytes) values (p_kind, d,
    jsonb_build_object('products', jsonb_array_length(d->'products'), 'categories', jsonb_array_length(d->'categories'), 'banners', jsonb_array_length(d->'banners'),
      'zones', jsonb_array_length(d->'zones'), 'coupons', jsonb_array_length(d->'coupons'), 'orders', jsonb_array_length(d->'orders')), octet_length(d::text)) returning id into n;
  delete from backups where kind = 'daily' and id not in (select id from backups where kind = 'daily' order by id desc limit 14);
  delete from backups where kind <> 'daily' and id not in (select id from backups where kind <> 'daily' order by id desc limit 20);
  return n;
end $$;

create or replace function backup_now() returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not private.is_owner() then raise exception 'OWNER_ONLY'; end if;
  return private.make_backup('manual');
end $$;

-- p_tables: any of products, categories, banners, zones, coupons, settings, orders
create or replace function restore_backup(p_id bigint, p_tables text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; safety bigint;
begin
  if not private.is_owner() then raise exception 'OWNER_ONLY'; end if;
  select data into d from backups where id = p_id; if d is null then raise exception 'NO_BACKUP'; end if;
  safety := private.make_backup('pre-restore');
  if 'products' = any(p_tables) then delete from products; insert into products (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'products') x; end if;
  if 'categories' = any(p_tables) then delete from categories; insert into categories (id, data) select x->>'id', x->'data' from jsonb_array_elements(d->'categories') x; end if;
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

revoke execute on function private.snapshot() from public, anon, authenticated;
revoke execute on function private.make_backup(text) from public, anon, authenticated;
revoke execute on function backup_now() from public, anon;
revoke execute on function restore_backup(bigint, text[]) from public, anon;
grant execute on function backup_now() to authenticated;
grant execute on function restore_backup(bigint, text[]) to authenticated;

-- every day 03:00 UAE (23:00 UTC)
select cron.unschedule('masaarna-daily-backup') where exists (select 1 from cron.job where jobname = 'masaarna-daily-backup');
select cron.schedule('masaarna-daily-backup', '0 23 * * *', 'select private.make_backup(''daily'')');
select private.make_backup('manual');
