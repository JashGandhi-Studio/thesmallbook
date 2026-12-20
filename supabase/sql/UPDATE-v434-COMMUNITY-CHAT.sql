-- ============================================================
-- v434 · THE COMMONS — complete chat setup (ONE FILE)
-- Run once in Supabase -> SQL Editor. Safe to run again.
--
-- This single file creates/updates everything The Commons needs:
--   1. public.community_chat      text, image, voice and book messages
--   2. storage bucket tsb-chat-media (public read, own-folder write/delete)
--   3. public.community_presence  private presence rows (no direct reads)
--   4. community_heartbeat()      keeps the reader's "here now" row fresh
--   5. community_active()         returns COUNTS only (total + per room)
--   6. Realtime publication for the chat table
-- ============================================================

-- ---------- 1 · MESSAGES ----------
create table if not exists public.community_chat (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null default 'Reader',
  avatar     text default '',
  room       text not null default 'general',
  body       text not null default ''
);

-- v434: richer message types. Every line is safe on an old table too.
alter table public.community_chat add column if not exists kind       text not null default 'text';
alter table public.community_chat add column if not exists media_url  text default '';
alter table public.community_chat add column if not exists media_path text default '';
alter table public.community_chat add column if not exists duration   numeric;
alter table public.community_chat add column if not exists book_id    text;
alter table public.community_chat add column if not exists book_title text;
alter table public.community_chat add column if not exists book_author text;
alter table public.community_chat alter column body set default '';

-- old text-only rules must go before the new rules arrive
alter table public.community_chat drop constraint if exists community_chat_body_check;
alter table public.community_chat drop constraint if exists community_chat_kind_check;

alter table public.community_chat
  add constraint community_chat_kind_check
  check (kind in ('text', 'image', 'voice', 'book'));

alter table public.community_chat
  add constraint community_chat_body_check
  check (
    char_length(coalesce(body, '')) <= 600
    and (
      char_length(coalesce(body, '')) >= 1
      or coalesce(media_url, '') <> ''
      or coalesce(book_id, '') <> ''
    )
  );

alter table public.community_chat
  drop constraint if exists community_chat_media_url_check;
alter table public.community_chat
  add constraint community_chat_media_url_check
  check (media_url is null or media_url = '' or media_url ~* '^https?://');

create index if not exists community_chat_room_time
  on public.community_chat (room, created_at desc);

alter table public.community_chat enable row level security;

drop policy if exists "commons read all" on public.community_chat;
create policy "commons read all" on public.community_chat
  for select to authenticated using (true);

drop policy if exists "commons insert own" on public.community_chat;
create policy "commons insert own" on public.community_chat
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "commons delete own" on public.community_chat;
create policy "commons delete own" on public.community_chat
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, delete on public.community_chat to authenticated;

-- ---------- 2 · MEDIA BUCKET (images + voice notes) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tsb-chat-media',
  'tsb-chat-media',
  true,
  10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/x-m4a',
    'audio/m4a', 'audio/ogg', 'audio/wav', 'audio/aac'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "commons media read" on storage.objects;
create policy "commons media read" on storage.objects
  for select using (bucket_id = 'tsb-chat-media');

drop policy if exists "commons media insert own" on storage.objects;
create policy "commons media insert own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tsb-chat-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "commons media delete own" on storage.objects;
create policy "commons media delete own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tsb-chat-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------- 3 · ACTIVE READERS (COUNT ONLY, NO NAMES) ----------
create table if not exists public.community_presence (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  room      text not null default 'general',
  last_seen timestamptz not null default now()
);

alter table public.community_presence enable row level security;
-- No select/insert/update policies on purpose: readers never read this
-- table directly. Only the two functions below touch it, so no name,
-- email or user id can leak. The page shows numbers only.
revoke all on public.community_presence from anon, authenticated;

create or replace function public.community_heartbeat(p_room text default 'general')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  insert into public.community_presence (user_id, room, last_seen)
  values (auth.uid(), coalesce(nullif(trim(p_room), ''), 'general'), now())
  on conflict (user_id) do update
    set room = excluded.room,
        last_seen = now();
end;
$$;

create or replace function public.community_active()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  total int := 0;
  rooms jsonb := '{}'::jsonb;
begin
  -- clear readers who left long ago
  delete from public.community_presence
   where last_seen < now() - interval '10 minutes';

  select count(*) into total
    from public.community_presence
   where last_seen > now() - interval '50 seconds';

  select coalesce(jsonb_object_agg(room, n), '{}'::jsonb) into rooms
    from (
      select room, count(*)::int as n
        from public.community_presence
       where last_seen > now() - interval '50 seconds'
       group by room
    ) s;

  return jsonb_build_object('total', total, 'rooms', rooms);
end;
$$;

revoke all on function public.community_heartbeat(text) from public;
revoke all on function public.community_active() from public;
grant execute on function public.community_heartbeat(text) to authenticated;
grant execute on function public.community_active() to authenticated;

-- ---------- 4 · LIVE TABLE ----------
do $$
begin
  alter publication supabase_realtime add table public.community_chat;
exception when others then null;
end $$;

-- ---------- 5 · PROFILE BACKFILL (names, @handles, photos) ----------
-- Some older accounts never got a profiles row, or had the name "Reader"
-- and no @handle, so their profile page looked blank. This fills only
-- what is missing. It never overwrites a real name, handle or photo.
do $$
begin
  insert into public.profiles (id, name, avatar_url, is_public)
  select u.id,
         left(coalesce(
           nullif(trim(u.raw_user_meta_data->>'name'), ''),
           nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
           nullif(trim(u.raw_user_meta_data->>'user_name'), ''),
           nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
           nullif(trim(u.raw_user_meta_data->>'username'), ''),
           nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
           'Reader'
         ), 40),
         coalesce(nullif(u.raw_user_meta_data->>'avatar_url', ''), nullif(u.raw_user_meta_data->>'picture', ''), ''),
         true
    from auth.users u
   where not exists (select 1 from public.profiles p where p.id = u.id)
  on conflict (id) do nothing;
exception when others then
  raise notice 'profile backfill insert skipped: %', sqlerrm;
end $$;

do $$
begin
  update public.profiles p
     set name = coalesce(
           nullif(left(trim(u.raw_user_meta_data->>'name'), 40), ''),
           nullif(left(trim(u.raw_user_meta_data->>'full_name'), 40), ''),
           nullif(left(trim(u.raw_user_meta_data->>'user_name'), 40), ''),
           nullif(left(trim(u.raw_user_meta_data->>'display_name'), 40), ''),
           nullif(left(trim(u.raw_user_meta_data->>'username'), 40), ''),
           nullif(left(trim(split_part(coalesce(u.email, ''), '@', 1)), 40), ''),
           p.name
         ),
         avatar_url = coalesce(
           nullif(trim(p.avatar_url), ''),
           nullif(u.raw_user_meta_data->>'avatar_url', ''),
           nullif(u.raw_user_meta_data->>'picture', '')
         )
    from auth.users u
   where u.id = p.id
     and (p.name is null or trim(p.name) = '' or lower(trim(p.name)) = 'reader');
exception when others then
  raise notice 'profile backfill name skipped: %', sqlerrm;
end $$;

-- give older profiles the @handle already saved in their account data
do $$
declare r record; h text;
begin
  for r in
    select u.id, u.raw_user_meta_data->>'username' as raw
      from auth.users u join public.profiles p on p.id = u.id
     where p.username is null or trim(p.username) = ''
  loop
    h := left(lower(regexp_replace(coalesce(r.raw, ''), '[^a-z0-9_]', '', 'g')), 20);
    if length(h) >= 3 and not exists (
      select 1 from public.profiles x where x.username = h and x.id <> r.id
    ) then
      update public.profiles set username = h where id = r.id;
    end if;
  end loop;
exception when others then
  raise notice 'profile backfill username skipped: %', sqlerrm;
end $$;

-- stories written under the old placeholder name now show the real name
update public.posts p
   set author_name = pr.name
  from public.profiles pr
 where pr.id = p.author_id
   and (p.author_name is null or trim(p.author_name) = '' or lower(trim(p.author_name)) = 'reader')
   and pr.name is not null and trim(pr.name) <> '';

-- make the new tables and functions visible to the API at once
notify pgrst, 'reload schema';
