-- Run once in Supabase (SQL editor): clock in & out, and compensation (pay slips).
create table if not exists public.attendance (
  id text primary key,
  name text not null default '',
  date text not null default '',
  clock_in text not null default '',
  clock_out text not null default '',
  place text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.payslips (
  id text primary key,
  name text not null default '',
  month text not null default '',
  net numeric not null default 0,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.attendance enable row level security;
alter table public.payslips enable row level security;
revoke all on public.attendance, public.payslips from anon;
grant select, insert, update, delete on public.attendance, public.payslips to authenticated;

-- staff see and record only their own days; admins see everyone's
drop policy if exists "attendance admin" on public.attendance;
create policy "attendance admin" on public.attendance for all to authenticated
  using (private.my_role() in ('Super Admin','Admin')) with check (private.my_role() in ('Super Admin','Admin'));
drop policy if exists "attendance own read" on public.attendance;
create policy "attendance own read" on public.attendance for select to authenticated using (name = private.my_name());
drop policy if exists "attendance own add" on public.attendance;
create policy "attendance own add" on public.attendance for insert to authenticated with check (name = private.my_name());
drop policy if exists "attendance own edit" on public.attendance;
create policy "attendance own edit" on public.attendance for update to authenticated using (name = private.my_name()) with check (name = private.my_name());

-- pay slips: only admins upload them, each person reads their own
drop policy if exists "payslip admin" on public.payslips;
create policy "payslip admin" on public.payslips for all to authenticated
  using (private.my_role() in ('Super Admin','Admin')) with check (private.my_role() in ('Super Admin','Admin'));
drop policy if exists "payslip own read" on public.payslips;
create policy "payslip own read" on public.payslips for select to authenticated using (name = private.my_name());
