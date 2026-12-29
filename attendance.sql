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

-- face registrations (numbers only, no photos) and missed-entry requests
create table if not exists public.faces (
  id text primary key,
  name text not null default '',
  descriptor jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.att_requests (
  id text primary key,
  name text not null default '',
  date text not null default '',
  clock_in text not null default '',
  clock_out text not null default '',
  status text not null default 'Pending',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.faces enable row level security;
alter table public.att_requests enable row level security;
revoke all on public.faces, public.att_requests from anon;
grant select, insert, update, delete on public.faces, public.att_requests to authenticated;

-- a person registers their face once; only an admin can change or delete it
drop policy if exists "face admin" on public.faces;
create policy "face admin" on public.faces for all to authenticated
  using (private.my_role() in ('Super Admin','Admin')) with check (private.my_role() in ('Super Admin','Admin'));
drop policy if exists "face own read" on public.faces;
create policy "face own read" on public.faces for select to authenticated using (name = private.my_name());
drop policy if exists "face own add" on public.faces;
create policy "face own add" on public.faces for insert to authenticated with check (name = private.my_name() and id = 'face-' || auth.uid());

-- staff send requests; admins and operations decide them
drop policy if exists "request approve" on public.att_requests;
create policy "request approve" on public.att_requests for all to authenticated
  using (private.my_role() in ('Super Admin','Admin','Operations')) with check (private.my_role() in ('Super Admin','Admin','Operations'));
drop policy if exists "request own read" on public.att_requests;
create policy "request own read" on public.att_requests for select to authenticated using (name = private.my_name());
drop policy if exists "request own add" on public.att_requests;
create policy "request own add" on public.att_requests for insert to authenticated with check (name = private.my_name() and status = 'Pending');

-- operations adds the attendance when it approves a request
drop policy if exists "attendance operations" on public.attendance;
create policy "attendance operations" on public.attendance for all to authenticated
  using (private.my_role() = 'Operations') with check (private.my_role() = 'Operations');
