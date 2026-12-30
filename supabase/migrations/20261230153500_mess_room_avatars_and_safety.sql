-- Umbil Mess Room v1.2: Profile Avatars & Clinical Charter Acceptance
-- Strictly additive & idempotent.

alter table public.mess_profiles
  add column if not exists avatar_url text,
  add column if not exists charter_accepted_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'mess_profiles_avatar_url_check'
  ) then
    alter table public.mess_profiles
      add constraint mess_profiles_avatar_url_check check (
        avatar_url is null
        or (avatar_url ~* '^https://' and char_length(avatar_url) <= 500)
      );
  end if;
end $$;

-- Dedicated Storage bucket for Mess Room clinician profile photos
-- Restricted to 2 MB and JPEG / PNG / WebP only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mess-avatars',
  'mess-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read for Mess Room avatars" on storage.objects;
create policy "Public read for Mess Room avatars"
  on storage.objects
  for select
  to public
  using (bucket_id = 'mess-avatars');
