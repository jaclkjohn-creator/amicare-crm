-- Run once in Supabase (SQL editor): warehouse stock movements.
create table if not exists public.stock_moves (
  id text primary key,
  kind text not null default 'In',
  item text not null default '',
  warehouse text not null default '',
  qty numeric not null default 0,
  date text not null default '',
  time text not null default '',
  "by" text not null default '',
  note text not null default '',
  ref text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.stock_moves enable row level security;
revoke all on public.stock_moves from anon;
grant select, insert, update, delete on public.stock_moves to authenticated;

-- every active staff member can see stock
drop policy if exists "stock read" on public.stock_moves;
create policy "stock read" on public.stock_moves for select to authenticated
  using (private.my_role() is not null);

-- admins and operations manage stock; dispatch staff can only record goods going out
drop policy if exists "stock manage" on public.stock_moves;
create policy "stock manage" on public.stock_moves for all to authenticated
  using (private.my_role() in ('Super Admin','Admin','Operations'))
  with check (private.my_role() in ('Super Admin','Admin','Operations'));
drop policy if exists "stock dispatch out" on public.stock_moves;
create policy "stock dispatch out" on public.stock_moves for all to authenticated
  using (kind = 'Out' and private.my_role() in ('Sion Dispatch','Mahim Dispatch','Bhiwandi Dispatch','Order Dispatch','Sample Head'))
  with check (kind = 'Out' and private.my_role() in ('Sion Dispatch','Mahim Dispatch','Bhiwandi Dispatch','Order Dispatch','Sample Head'));

-- purchase orders uploaded from Zoho PDFs
create table if not exists public.purchases (
  id text primary key,
  number text not null default '',
  date text not null default '',
  vendor text not null default '',
  warehouse text not null default '',
  total numeric not null default 0,
  lines jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists purchases_number on public.purchases (lower(number));
alter table public.purchases enable row level security;
revoke all on public.purchases from anon;
grant select, insert, update, delete on public.purchases to authenticated;
drop policy if exists "purchase manage" on public.purchases;
create policy "purchase manage" on public.purchases for all to authenticated
  using (private.my_role() in ('Super Admin','Admin','Operations'))
  with check (private.my_role() in ('Super Admin','Admin','Operations'));
