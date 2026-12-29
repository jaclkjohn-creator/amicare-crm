-- Phone reminders (clock in, calls, follow-ups, payments, tasks). Run in Supabase > SQL Editor, after attendance.sql.
-- Before running, replace YOUR-SITE and YOUR-CRON-SECRET in the editor. Never save the real secret in this file.

-- 1. The phones that asked for reminders
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
-- 2. What should ring, and when
create table if not exists public.push_queue (
  id text primary key,
  user_id uuid not null default auth.uid(),
  at timestamptz not null,
  title text not null default '',
  body text not null default '',
  href text not null default '',
  sent_at timestamptz
);
create index if not exists push_queue_due on public.push_queue (at) where sent_at is null;

alter table public.push_subs enable row level security;
alter table public.push_queue enable row level security;
revoke all on public.push_subs, public.push_queue from anon;
grant select, insert, update, delete on public.push_subs, public.push_queue to authenticated;
drop policy if exists "push own" on public.push_subs;
create policy "push own" on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "queue own" on public.push_queue;
create policy "queue own" on public.push_queue for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3. Check every 5 minutes
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobname) from cron.job where jobname like 'clock-in-reminder%' or jobname = 'crm-reminders';
select cron.schedule('crm-reminders', '*/5 * * * *', $$
  select net.http_post(url := 'https://YOUR-SITE/api/remind', headers := '{"Authorization":"Bearer YOUR-CRON-SECRET","Content-Type":"application/json"}'::jsonb);
$$);
