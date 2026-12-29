-- TheSmallBook · v439 platform pack
-- Run once in Supabase SQL Editor. Safe to run again (idempotent).
-- Adds: role-based access (user_roles), edge metrics + P95, durable job queue,
-- atomic rate limits, and retention pruning. No existing table is changed.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- 1. RBAC: reader / moderator / founder
-- ------------------------------------------------------------------
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'reader' check (role in ('reader','moderator','founder')),
  updated_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;

create or replace function public.tsb_role(p_uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.user_roles where user_id = p_uid), 'reader');
$$;

create or replace function public.tsb_has_role(p_role text, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_role = 'reader' then true
    when p_role = 'moderator' then public.tsb_role(p_uid) in ('moderator','founder')
    when p_role = 'founder' then public.tsb_role(p_uid) = 'founder'
    else false
  end;
$$;

-- A reader sees only their own role; a founder sees every role.
drop policy if exists "roles read own or founder" on public.user_roles;
create policy "roles read own or founder" on public.user_roles
  for select using (user_id = auth.uid() or public.tsb_has_role('founder'));

-- Role changes go through one guarded function so the last founder cannot be removed.
create or replace function public.tsb_set_role(p_uid uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare founders int;
begin
  if auth.uid() is null or not public.tsb_has_role('founder') then
    raise exception 'only a signed-in founder can change roles' using errcode = '42501';
  end if;
  if p_role not in ('reader','moderator','founder') then
    raise exception 'unknown role: %', p_role;
  end if;
  if p_role <> 'founder' then
    select count(*) into founders from public.user_roles where role = 'founder';
    if founders <= 1 and exists (select 1 from public.user_roles where user_id = p_uid and role = 'founder') then
      raise exception 'cannot remove the last founder' using errcode = '23514';
    end if;
  end if;
  insert into public.user_roles(user_id, role, updated_at) values (p_uid, p_role, now())
  on conflict (user_id) do update set role = excluded.role, updated_at = now();
end;
$$;
revoke all on function public.tsb_set_role(uuid, text) from public, anon;
grant execute on function public.tsb_set_role(uuid, text) to authenticated;

-- Role lookups are used inside RLS policies; keep them narrow.
revoke all on function public.tsb_role(uuid) from public, anon;
revoke all on function public.tsb_has_role(text, uuid) from public, anon;
grant execute on function public.tsb_role(uuid) to authenticated, service_role;
grant execute on function public.tsb_has_role(text, uuid) to authenticated, service_role;

-- First founder bootstrap (run once by hand with your auth user id):
--   insert into public.user_roles(user_id, role) values ('<your-auth-user-id>', 'founder')
--   on conflict (user_id) do update set role = 'founder';

-- ------------------------------------------------------------------
-- 2. Edge metrics + P95
-- ------------------------------------------------------------------
create table if not exists public.edge_metrics (
  id bigserial primary key,
  fn text not null,
  status int not null default 0,
  duration_ms numeric(10,2) not null default 0,
  trace_id text,
  user_id uuid,
  at timestamptz not null default now()
);
create index if not exists edge_metrics_fn_at_idx on public.edge_metrics (fn, at desc);
create index if not exists edge_metrics_at_idx on public.edge_metrics (at desc);
alter table public.edge_metrics enable row level security;

drop policy if exists "metrics founder read" on public.edge_metrics;
create policy "metrics founder read" on public.edge_metrics
  for select using (public.tsb_has_role('founder'));
-- The service role writes metrics and bypasses RLS. Authenticated users cannot read or write.

create or replace function public.edge_p95(p_hours int default 24)
returns table (fn text, requests bigint, errors bigint, p50 numeric, p95 numeric, p99 numeric, max_ms numeric)
language sql stable security definer set search_path = public as $$
  select fn,
         count(*) as requests,
         count(*) filter (where status >= 500 or status = 0) as errors,
         round(percentile_cont(0.50) within group (order by duration_ms)::numeric, 1) as p50,
         round(percentile_cont(0.95) within group (order by duration_ms)::numeric, 1) as p95,
         round(percentile_cont(0.99) within group (order by duration_ms)::numeric, 1) as p99,
         round(max(duration_ms)::numeric, 1) as max_ms
  from public.edge_metrics
  where at >= now() - make_interval(hours => greatest(1, p_hours))
  group by fn
  order by requests desc;
$$;
revoke all on function public.edge_p95(int) from public, anon, authenticated;
grant execute on function public.edge_p95(int) to service_role;

-- ------------------------------------------------------------------
-- 3. Durable job queue (at-least-once, locking-safe)
-- ------------------------------------------------------------------
create table if not exists public.job_queue (
  id bigserial primary key,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  run_at timestamptz not null default now(),
  attempts int not null default 0,
  max_attempts int not null default 5,
  locked_at timestamptz,
  locked_by text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_queue_ready_idx on public.job_queue (status, run_at);
alter table public.job_queue enable row level security;
drop policy if exists "jobs founder read" on public.job_queue;
create policy "jobs founder read" on public.job_queue
  for select using (public.tsb_has_role('founder'));

create or replace function public.tsb_enqueue_job(p_kind text, p_payload jsonb default '{}'::jsonb, p_run_at timestamptz default now())
returns bigint language sql security definer set search_path = public as $$
  insert into public.job_queue(kind, payload, run_at) values (p_kind, coalesce(p_payload,'{}'::jsonb), coalesce(p_run_at, now())) returning id;
$$;
revoke all on function public.tsb_enqueue_job(text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.tsb_enqueue_job(text, jsonb, timestamptz) to service_role;

-- Claim one ready job. SKIP LOCKED lets several workers run at once safely.
create or replace function public.tsb_claim_job(p_worker text default 'worker')
returns setof public.job_queue language plpgsql security definer set search_path = public as $$
begin
  return query
  with next as (
    select id from public.job_queue
    where status = 'queued' and run_at <= now()
    order by run_at, id
    for update skip locked
    limit 1
  )
  update public.job_queue j
     set status = 'running', attempts = j.attempts + 1,
         locked_at = now(), locked_by = coalesce(nullif(p_worker,''), 'worker'), updated_at = now()
    from next where j.id = next.id
  returning j.*;
end;
$$;
revoke all on function public.tsb_claim_job(text) from public, anon, authenticated;
grant execute on function public.tsb_claim_job(text) to service_role;

create or replace function public.tsb_complete_job(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update public.job_queue set status = 'done', updated_at = now(), locked_at = null where id = p_id;
$$;
revoke all on function public.tsb_complete_job(bigint) from public, anon, authenticated;
grant execute on function public.tsb_complete_job(bigint) to service_role;

create or replace function public.tsb_fail_job(p_id bigint, p_error text default 'failed')
returns void language sql security definer set search_path = public as $$
  update public.job_queue
     set last_error = left(coalesce(p_error,'failed'), 800),
         updated_at = now(), locked_at = null,
         status = case when attempts >= max_attempts then 'failed' else 'queued' end,
         run_at = case when attempts >= max_attempts then run_at
                       else now() + make_interval(secs => least(3600, (30 * power(2, greatest(0, attempts)))) ) end
   where id = p_id;
$$;
revoke all on function public.tsb_fail_job(bigint, text) from public, anon, authenticated;
grant execute on function public.tsb_fail_job(bigint, text) to service_role;

-- Stuck jobs left in "running" by a crashed worker go back to the queue.
create or replace function public.tsb_reap_jobs()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.job_queue
     set status = case when attempts >= max_attempts then 'failed' else 'queued' end,
         locked_at = null, updated_at = now(),
         last_error = coalesce(last_error, 'worker timeout')
   where status = 'running' and locked_at < now() - interval '10 minutes';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.tsb_reap_jobs() from public, anon, authenticated;
grant execute on function public.tsb_reap_jobs() to service_role;

-- ------------------------------------------------------------------
-- 4. Atomic rate limit buckets
-- ------------------------------------------------------------------
create table if not exists public.api_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);
alter table public.api_rate_limits enable row level security;

create or replace function public.tsb_rate_limit(p_bucket text, p_limit int default 60, p_window_sec int default 60)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_win timestamptz;
  v_hits int;
begin
  if p_limit < 1 or p_window_sec < 1 then return false; end if;
  v_win := to_timestamp(floor(extract(epoch from now()) / p_window_sec) * p_window_sec);
  insert into public.api_rate_limits(bucket, window_start, hits)
  values (left(p_bucket, 160), v_win, 1)
  on conflict (bucket, window_start)
  do update set hits = public.api_rate_limits.hits + 1
  returning hits into v_hits;
  return coalesce(v_hits, 1) <= p_limit;
end;
$$;
revoke all on function public.tsb_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.tsb_rate_limit(text, int, int) to service_role;

-- ------------------------------------------------------------------
-- 5. Retention: keep metrics 30 days, rate buckets 1 day, prune jobs 30 days
-- ------------------------------------------------------------------
create or replace function public.tsb_prune_platform()
returns void language sql security definer set search_path = public as $$
  delete from public.edge_metrics where at < now() - interval '30 days';
  delete from public.api_rate_limits where window_start < now() - interval '1 day';
  delete from public.job_queue where status in ('done','failed') and updated_at < now() - interval '30 days';
$$;
revoke all on function public.tsb_prune_platform() from public, anon, authenticated;
grant execute on function public.tsb_prune_platform() to service_role;

-- Optional scheduled pruning in Supabase (pg_cron):
-- select cron.schedule('tsb-platform-prune', '20 3 * * *', 'select public.tsb_prune_platform();');
-- select cron.schedule('tsb-platform-reap', '*/10 * * * *', 'select public.tsb_reap_jobs();');
