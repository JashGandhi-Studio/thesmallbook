-- ============================================================
-- TheSmallBook · Build 432 · READER POSTS, PROFILES & EVENTS FIX
-- Run ONCE in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again. Nothing here deletes data.
--
-- Why this file exists
--   Readers reported that:
--     · published stories did not show up for other people,
--     · profile photos did not appear,
--     · screen time and event counts looked empty.
--
--   The app talks to Supabase with the public "anon" key until a
--   reader signs in. If PUBLIC read access or the table GRANTs are
--   missing (an older SQL file may have removed them), every public
--   read fails and the feed shows nothing. This file re-asserts the
--   exact walls the app needs: everyone reads public posts, readers
--   write only as themselves, and the anon role may read only what
--   is public.
-- ============================================================

-- 1 · Make sure the posts table has every column the app writes
create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid,
  created_at timestamptz default now()
);
alter table public.posts add column if not exists author_name   text not null default 'Reader';
alter table public.posts add column if not exists author_avatar text;
alter table public.posts add column if not exists title         text;
alter table public.posts add column if not exists subtitle      text;
alter table public.posts add column if not exists body          text;
alter table public.posts add column if not exists cover_url     text;
alter table public.posts add column if not exists audio_url     text;
alter table public.posts add column if not exists kind          text not null default 'text';
alter table public.posts add column if not exists tags          text[] not null default '{}';
alter table public.posts add column if not exists no_download   boolean not null default true;

-- 2 · Row level security stays ON, with public read restored
alter table public.posts enable row level security;

drop policy if exists "read all" on public.posts;
create policy "read all" on public.posts
  for select to anon, authenticated using (true);

drop policy if exists "write own" on public.posts;
create policy "write own" on public.posts
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "update own posts" on public.posts;
create policy "update own posts" on public.posts
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "delete own posts" on public.posts;
create policy "delete own posts" on public.posts
  for delete to authenticated using (auth.uid() = author_id);

-- 3 · Table grants (RLS filters rows, GRANT opens the door first)
grant usage on schema public to anon, authenticated;
grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;

-- comments, likes, follows: public read, own writes
alter table public.comments enable row level security;
drop policy if exists "read all c" on public.comments;
create policy "read all c" on public.comments for select to anon, authenticated using (true);
drop policy if exists "write own c" on public.comments;
create policy "write own c" on public.comments for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "del own c" on public.comments;
create policy "del own c" on public.comments for delete to authenticated using (auth.uid() = author_id);
grant select on public.comments to anon, authenticated;
grant insert, delete on public.comments to authenticated;

alter table public.likes enable row level security;
drop policy if exists "read all l" on public.likes;
create policy "read all l" on public.likes for select to anon, authenticated using (true);
drop policy if exists "write own l" on public.likes;
create policy "write own l" on public.likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "del own l" on public.likes;
create policy "del own l" on public.likes for delete to authenticated using (auth.uid() = user_id);
grant select on public.likes to anon, authenticated;
grant insert, delete on public.likes to authenticated;

alter table public.follows enable row level security;
drop policy if exists "read all f" on public.follows;
create policy "read all f" on public.follows for select to anon, authenticated using (true);
drop policy if exists "write own f" on public.follows;
create policy "write own f" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
drop policy if exists "del own f" on public.follows;
create policy "del own f" on public.follows for delete to authenticated using (auth.uid() = follower_id);
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

-- 4 · Profiles: public read (so names and photos appear), own edit only
alter table public.profiles enable row level security;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists is_public boolean not null default true;
drop policy if exists "read all p" on public.profiles;
create policy "read all p" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "insert own p" on public.profiles;
create policy "insert own p" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "update own p" on public.profiles;
create policy "update own p" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- 5 · Events (visits, page views, time) are append-only
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  user_id    uuid,
  name       text not null,
  props      jsonb not null default '{}'::jsonb,
  at         timestamptz not null default now()
);
alter table public.events enable row level security;
drop policy if exists "events append" on public.events;
create policy "events append" on public.events for insert to anon, authenticated with check (true);
grant insert on public.events to anon, authenticated;

-- 6 · Receipt: what a visitor can see now (every row should be true)
select
  (select count(*) from pg_policies where schemaname='public' and tablename='posts'    and cmd='SELECT') > 0 as posts_public_read,
  (select count(*) from pg_policies where schemaname='public' and tablename='profiles' and cmd='SELECT') > 0 as profiles_public_read,
  (select count(*) from pg_policies where schemaname='public' and tablename='events'   and cmd='INSERT') > 0 as events_append,
  (select has_table_privilege('anon','public.posts','SELECT')) as anon_reads_posts,
  (select count(*) from public.posts) as posts_in_database;

-- 7 · Optional: if a flood trigger blocks normal posting, re-state it
-- (same limits as v424: 10 posts an hour, 30 a day per reader)
create or replace function public.tsb_posts_flood() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is null then return new; end if;
  if (select count(*) from public.posts
       where author_id = new.author_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'slow down: too many posts in an hour' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.posts
       where author_id = new.author_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'daily post limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists posts_flood on public.posts;
create trigger posts_flood before insert on public.posts
  for each row execute function public.tsb_posts_flood();

-- ============================================================
-- 8 · CASE FILE KIT ORDERS (fixes Kit Two sync + UTR save)
-- ------------------------------------------------------------
-- v423 allowed base prices 9900 / 12900 / 15900 only. Kit Two
-- costs 19900 / 22900, so every Kit Two order was rejected by
-- the database. This opens the right price range, adds the kit
-- column and the UTR columns the bill already writes to.
-- Safe to run again. Does nothing if kit_orders is not created.
-- ============================================================
do $$
begin
  if to_regclass('public.kit_orders') is null then
    raise notice 'kit_orders table not found - run supabase/sql/RUN-THIS-v423.sql first';
  else
    alter table public.kit_orders add column if not exists kit text not null default 'one';
    alter table public.kit_orders add column if not exists utr text;
    alter table public.kit_orders add column if not exists utr_ts timestamptz;

    alter table public.kit_orders drop constraint if exists kit_orders_base_paise_check;
    alter table public.kit_orders add constraint kit_orders_base_paise_check
      check (base_paise in (9900, 12900, 15900, 19900, 22900));

    alter table public.kit_orders drop constraint if exists kit_orders_total_paise_check;
    alter table public.kit_orders add constraint kit_orders_total_paise_check
      check (total_paise between 9900 and 28900);

    alter table public.kit_orders drop constraint if exists kit_orders_kit_check;
    alter table public.kit_orders add constraint kit_orders_kit_check
      check (kit in ('one', 'two'));

    alter table public.kit_orders enable row level security;

    drop policy if exists "kit orders: public insert" on public.kit_orders;
    create policy "kit orders: public insert" on public.kit_orders
      for insert to anon, authenticated
      with check (status = 'placed');

    /* v432b: no direct public UPDATE grant. A plain PATCH returns 204 even
       when zero rows change, so the app could not tell that the UTR was
       not saved. UTR writes go through kit_save_utr() below, which returns
       true only when one placed order was actually updated. */
    drop policy if exists "kit orders: buyer utr" on public.kit_orders;
    revoke all on public.kit_orders from anon, authenticated;
    grant insert on public.kit_orders to anon, authenticated;
  end if;
end $$;

create or replace function public.kit_save_utr(p_order_id text, p_utr text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if p_order_id is null or length(trim(p_order_id)) = 0 then return false; end if;
  if p_utr is null or p_utr !~ '^[0-9]{12}$' then return false; end if;
  update public.kit_orders
     set utr = p_utr, utr_ts = now()
   where order_id = p_order_id and status = 'placed';
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function public.kit_save_utr(text, text) from public;
grant execute on function public.kit_save_utr(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
