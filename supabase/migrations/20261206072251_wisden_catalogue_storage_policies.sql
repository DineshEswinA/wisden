-- Private catalogue photo storage for the Wisden Supabase project.
-- Object paths are: <business UUID>/<catalogue item UUID>/<generated filename>.
-- Keep the bucket private: app reads use short-lived signed URLs.

update storage.buckets
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'wisden';

drop policy if exists "Wisden catalogue image select" on storage.objects;
create policy "Wisden catalogue image select"
on storage.objects for select to authenticated
using (
  bucket_id = 'wisden'
  and exists (
    select 1 from public.businesses b
    where b.id::text = (storage.foldername(name))[1]
      and b.owner_user_id = (select auth.uid())
  )
);

drop policy if exists "Wisden catalogue image insert" on storage.objects;
create policy "Wisden catalogue image insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'wisden'
  and exists (
    select 1 from public.businesses b
    where b.id::text = (storage.foldername(name))[1]
      and b.owner_user_id = (select auth.uid())
  )
);

drop policy if exists "Wisden catalogue image update" on storage.objects;
create policy "Wisden catalogue image update"
on storage.objects for update to authenticated
using (
  bucket_id = 'wisden'
  and exists (
    select 1 from public.businesses b
    where b.id::text = (storage.foldername(name))[1]
      and b.owner_user_id = (select auth.uid())
  )
)
with check (
  bucket_id = 'wisden'
  and exists (
    select 1 from public.businesses b
    where b.id::text = (storage.foldername(name))[1]
      and b.owner_user_id = (select auth.uid())
  )
);

drop policy if exists "Wisden catalogue image delete" on storage.objects;
create policy "Wisden catalogue image delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'wisden'
  and exists (
    select 1 from public.businesses b
    where b.id::text = (storage.foldername(name))[1]
      and b.owner_user_id = (select auth.uid())
  )
);
