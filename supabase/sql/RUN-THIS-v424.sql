-- ════════════════════════════════════════════════════════════════════
-- TheSmallBook · Build 424 · SECURITY HARDENING — run this whole file
-- once in Supabase → SQL Editor → New query → paste → Run.
-- It is safe to run more than once (everything is drop-if-exists /
-- create-or-replace). Nothing here deletes data.
--
-- What it does:
--   1 · DMs: the person who RECEIVES a message can no longer rewrite it.
--       Updates split into "edit own dms" (sender) and "mark dms read"
--       (receiver), plus a guard trigger so a receiver may only flip
--       read / hidden_for, and nobody can re-route a sent message.
--   2 · Flood guards: per-account write caps inside the database itself
--       (posts 10/hr · 30/day, comments 30/hr · 150/day,
--        messages 60/10min · 500/day, kit orders 5/day per phone).
--       Bots with throwaway accounts hit a wall no script can climb.
--   3 · A receipt at the end: every count must match its "want".
--
-- TWO MANUAL STEPS this file cannot do for you (see REPORT-v424.md):
--   A · Redeploy the push-notify Edge Function with the new code and
--       make sure its CRON_SECRET secret is set. Without the secret the
--       function now refuses everyone (fail closed, by design).
--   B · In Authentication → Settings, confirm sign-up rate limits are
--       on (they are by default) — that is Supabase's front door lock.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · DM integrity ────────────────────────────────────────────────
drop policy if exists "manage own dms" on public.messages;
drop policy if exists "edit own dms" on public.messages;
create policy "edit own dms" on public.messages for update
  using (auth.uid() = sender_id)
  with check (auth.uid() = sender_id);
drop policy if exists "mark dms read" on public.messages;
create policy "mark dms read" on public.messages for update
  using (auth.uid() = receiver_id)
  with check (auth.uid() = receiver_id);

create or replace function public.tsb_messages_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  changed text[];
begin
  if new.id is distinct from old.id
     or new.sender_id is distinct from old.sender_id
     or new.receiver_id is distinct from old.receiver_id
     or new.created_at is distinct from old.created_at then
    raise exception 'a message cannot be re-routed after it is sent'
      using errcode = 'check_violation';
  end if;
  if auth.uid() = old.receiver_id and auth.uid() is distinct from old.sender_id then
    select array_agg(k) into changed from (
      select key as k from jsonb_each(to_jsonb(new))
      where (to_jsonb(new) -> key) is distinct from (to_jsonb(old) -> key)
    ) s;
    if changed is not null and not (changed <@ array['read', 'hidden_for']) then
      raise exception 'the receiver can only mark a message read or hide it'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists messages_guard on public.messages;
create trigger messages_guard before update on public.messages
  for each row execute function public.tsb_messages_guard();

-- ── 2 · Flood guards ────────────────────────────────────────────────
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

create or replace function public.tsb_comments_flood() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is null then return new; end if;
  if (select count(*) from public.comments
       where author_id = new.author_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'slow down: too many comments in an hour' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.comments
       where author_id = new.author_id and created_at > now() - interval '1 day') >= 150 then
    raise exception 'daily comment limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists comments_flood on public.comments;
create trigger comments_flood before insert on public.comments
  for each row execute function public.tsb_comments_flood();

create or replace function public.tsb_messages_flood() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.sender_id is null then return new; end if;
  if (select count(*) from public.messages
       where sender_id = new.sender_id and created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'slow down: too many messages in a few minutes' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.messages
       where sender_id = new.sender_id and created_at > now() - interval '1 day') >= 500 then
    raise exception 'daily message limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists messages_flood on public.messages;
create trigger messages_flood before insert on public.messages
  for each row execute function public.tsb_messages_flood();

-- kit orders: one phone can place at most 5 orders a day (only when the
-- v423 kit table exists; skipped quietly if you have not run v423 yet)
do $$
begin
  if to_regclass('public.kit_orders') is not null then
    execute $e$
      create or replace function public.tsb_kit_orders_flood() returns trigger
      language plpgsql security definer set search_path = public as $f$
      begin
        if (select count(*) from public.kit_orders
             where phone = new.phone and created_at > now() - interval '1 day') >= 5 then
          raise exception 'too many kit orders from this number today'
            using errcode = 'check_violation';
        end if;
        return new;
      end $f$;
    $e$;
    execute 'drop trigger if exists kit_orders_flood on public.kit_orders';
    execute 'create trigger kit_orders_flood before insert on public.kit_orders
               for each row execute function public.tsb_kit_orders_flood()';
  end if;
end $$;

-- ── 3 · THE RECEIPT — every number must match its "want" ───────────
select
  (select count(*) from pg_policies
     where schemaname = 'public' and tablename = 'messages'
       and policyname in ('read own dms', 'send dms', 'del own dms',
                          'edit own dms', 'mark dms read'))
    as dm_policies_want_5,
  (select count(*) from pg_policies
     where schemaname = 'public' and policyname = 'manage own dms')
    as old_open_policy_want_0,
  (select count(*) from pg_trigger
     where tgname in ('messages_guard', 'messages_flood', 'posts_flood',
                      'comments_flood') and not tgisinternal)
    as guards_want_4,
  (select count(*) from pg_trigger
     where tgname = 'kit_orders_flood' and not tgisinternal)
    as kit_guard_want_1_if_v423_run;
