-- Profile photos and images in posts: run once in Supabase → SQL Editor. Safe to re-run.

alter table profiles add column if not exists avatar_url text;
alter table posts add column if not exists image_url text;
grant update (full_name, dept, bio, interests, avatar_url) on profiles to authenticated;

-- Public buckets: anyone can view, signed-in people upload only into their own folder (<user id>/file).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('post-images', 'post-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "ac images read" on storage.objects;
drop policy if exists "ac images upload own" on storage.objects;
drop policy if exists "ac images update own" on storage.objects;
drop policy if exists "ac images delete own" on storage.objects;

create policy "ac images read" on storage.objects for select
  using (bucket_id in ('avatars', 'post-images'));
create policy "ac images upload own" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'post-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "ac images update own" on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'post-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "ac images delete own" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'post-images') and (storage.foldername(name))[1] = auth.uid()::text);
