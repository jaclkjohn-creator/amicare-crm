-- Ami Care CRM: run once in Supabase > SQL Editor, on a new project.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null unique,
  role text not null check (role in ('Super Admin','Admin','Sales Manager','Sales Executive','Marketing','Order Dispatch','Accounts','Sample Head','Sion Dispatch','Bhiwandi Dispatch')),
  status text not null default 'Active' check (status in ('Active','Inactive'))
);

-- every CRM record (lead, customer, invoice...) is one row
create table public.records (
  kind text not null check (kind in ('leads','items','customers','quotes','salesorders','invoices','challans','samples','sampleinvoices','reminders','payments','creditnotes','vendors','bills','expenses','settings')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
create unique index records_number on public.records (kind, (data->>'number')) where coalesce(data->>'number','') <> '';

create schema if not exists private;

create function private.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() and status = 'Active' $$;

create function private.my_name() returns text language sql stable security definer set search_path = '' as
$$ select name from public.profiles where id = auth.uid() and status = 'Active' $$;

create function private.my_invoice(num text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.records where kind = 'invoices' and data->>'number' = num and data->>'owner' = private.my_name()) $$;

-- same permissions as the CRM screens
create function private.allowed(k text, d jsonb, writing boolean) returns boolean
language sql stable security definer set search_path = '' as
$$
  select coalesce(case private.my_role()
    when 'Super Admin' then true
    when 'Admin' then true
    when 'Sales Manager' then k in ('leads','customers','quotes','salesorders','samples','reminders')
      or (not writing and k in ('items','settings','invoices','challans','payments','sampleinvoices'))
    when 'Sales Executive' then
      (not writing and k in ('items','settings'))
      or (k in ('leads','customers','quotes','salesorders','samples','reminders') and d->>'owner' = private.my_name())
      or (not writing and k in ('invoices','challans','sampleinvoices') and d->>'owner' = private.my_name())
      or (not writing and k = 'payments' and private.my_invoice(d->>'invoice'))
    when 'Marketing' then k in ('leads','reminders') or (not writing and k in ('items','settings','customers'))
    when 'Order Dispatch' then k in ('challans','reminders') or (not writing and k in ('items','settings','customers','salesorders','samples'))
    when 'Sample Head' then k = 'samples' or (not writing and k in ('items','settings','customers'))
    when 'Sion Dispatch' then k = 'samples' or (not writing and k in ('items','settings','customers'))
    when 'Bhiwandi Dispatch' then k = 'samples' or (not writing and k in ('items','settings','customers'))
    when 'Accounts' then k in ('invoices','payments','creditnotes','vendors','bills','expenses','reminders','samples','sampleinvoices')
      or (not writing and k in ('items','settings','customers','quotes','salesorders','challans','samples'))
  end, false)
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

alter table public.profiles enable row level security;
alter table public.records enable row level security;
revoke all on public.profiles, public.records from anon;
grant select, insert, update, delete on public.profiles, public.records to authenticated;

create policy "staff see profiles" on public.profiles for select to authenticated
  using (private.my_role() is not null or id = auth.uid());
-- only a Super Admin can create or change a Super Admin
create policy "admins manage profiles" on public.profiles for all to authenticated
  using (private.my_role() = 'Super Admin' or (private.my_role() = 'Admin' and role <> 'Super Admin'))
  with check (private.my_role() = 'Super Admin' or (private.my_role() = 'Admin' and role <> 'Super Admin'));

create policy "read" on public.records for select to authenticated
  using (private.allowed(kind, data, false));
create policy "add" on public.records for insert to authenticated
  with check (private.allowed(kind, data, true));
create policy "edit" on public.records for update to authenticated
  using (private.allowed(kind, data, true)) with check (private.allowed(kind, data, true));
create policy "delete" on public.records for delete to authenticated
  using (private.my_role() in ('Super Admin','Admin'));
