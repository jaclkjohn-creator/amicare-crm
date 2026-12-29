-- Clock in reminders. Run in Supabase > SQL Editor, after attendance.sql.
-- Before running part 2, replace YOUR-SITE and YOUR-CRON-SECRET in the editor. Never save the real secret in this file.

-- 1. The phones that asked for reminders
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists "push own" on public.push_subs;
create policy "push own" on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Send at 10:00 and 10:20 Indian time, Monday to Saturday (the times below are UTC)
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('clock-in-reminder', '30 4 * * 1-6', $$
  select net.http_post(url := 'https://YOUR-SITE/api/remind', headers := '{"Authorization":"Bearer YOUR-CRON-SECRET"}'::jsonb);
$$);
select cron.schedule('clock-in-reminder-again', '50 4 * * 1-6', $$
  select net.http_post(url := 'https://YOUR-SITE/api/remind', headers := '{"Authorization":"Bearer YOUR-CRON-SECRET"}'::jsonb);
$$);
