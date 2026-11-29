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
