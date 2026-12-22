-- Run once in the Supabase SQL Editor. Holds API keys saved from inside the CRM.
-- Row level security is on with no policies, so staff logins cannot read it; only the server can.
create table if not exists public.api_keys (
  name text primary key,
  value text not null default ''
);
alter table public.api_keys enable row level security;
revoke all on public.api_keys from anon, authenticated;
grant select, insert, update, delete on public.api_keys to service_role;
