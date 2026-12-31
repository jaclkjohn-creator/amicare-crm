-- Run once in Supabase (SQL editor) after supabase.sql: employee documents.
create table if not exists public.doc_types (
  id text primary key,
  name text not null default '',
  required boolean not null default false,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.staff_docs (
  id text primary key,
  uid text not null default '',
  name text not null default '',
  type text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.doc_types enable row level security;
alter table public.staff_docs enable row level security;
revoke all on public.doc_types, public.staff_docs from anon;
grant select, insert, update, delete on public.doc_types, public.staff_docs to authenticated;

-- everyone reads the list of documents asked for; only admins change it
drop policy if exists "doc types read" on public.doc_types;
create policy "doc types read" on public.doc_types for select to authenticated using (true);
drop policy if exists "doc types admin" on public.doc_types;
create policy "doc types admin" on public.doc_types for all to authenticated
  using (private.my_role() in ('Super Admin','Admin')) with check (private.my_role() in ('Super Admin','Admin'));

-- a person sees and uploads only their own documents; admins see everyone's
drop policy if exists "staff docs own" on public.staff_docs;
create policy "staff docs own" on public.staff_docs for all to authenticated
  using (uid = auth.uid()::text) with check (uid = auth.uid()::text);
drop policy if exists "staff docs admin" on public.staff_docs;
create policy "staff docs admin" on public.staff_docs for all to authenticated
  using (private.my_role() in ('Super Admin','Admin')) with check (private.my_role() in ('Super Admin','Admin'));
