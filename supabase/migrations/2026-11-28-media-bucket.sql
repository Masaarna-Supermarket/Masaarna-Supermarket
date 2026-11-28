-- Media library bucket for banner pictures/videos and product photos (D-46).
-- Public read (the storefront shows them); only staff with marketing or product rights can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520,
        array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media staff list"   on storage.objects;
drop policy if exists "media staff upload" on storage.objects;
drop policy if exists "media staff update" on storage.objects;
drop policy if exists "media staff delete" on storage.objects;

-- Listing the library (the public URL works without this; the bucket is public).
create policy "media staff list" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select private.is_staff()));

create policy "media staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and ((select private.has_perm('marketing.edit')) or (select private.has_perm('products.edit'))));

create policy "media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and ((select private.has_perm('marketing.edit')) or (select private.has_perm('products.edit'))));

create policy "media staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((select private.has_perm('marketing.edit')) or (select private.has_perm('products.edit'))));
