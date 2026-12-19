-- Ami Care CRM: full database schema for Supabase.
-- Run in Supabase > SQL Editor. Safe to re-run on an existing project.

-- 1. Staff logins and roles (linked to Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null unique,
  role text not null,
  status text not null default 'Active' check (status in ('Active','Inactive'))
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (
  role in (
    'Super Admin','Admin','Sales Manager','Sales Executive','Marketing',
    'Operations','Order Dispatch','Accounts','Sample Head','Sion Dispatch','Bhiwandi Dispatch','Mahim Dispatch'
  )
);

-- 2. Leads
create table if not exists public.leads (
  id text primary key,
  name text not null default '',
  phone text not null default '',
  source text not null default '',
  segment text not null default '',
  stage text not null default 'New',
  reason text not null default '',
  followup text not null default '',
  followup_time text not null default '',
  reminder text not null default '',
  owner text not null default '',
  notes text not null default '',
  amount numeric,
  stage_date text not null default '',
  stage_value numeric,
  items jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Products & Services (Items)
create table if not exists public.items (
  id text primary key,
  name text not null unique,
  type text not null default 'Goods',
  unit text not null default '',
  hsn text not null default '',
  rate numeric not null default 0,
  cost numeric not null default 0,
  tax numeric not null default 0,
  stock numeric,
  description text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Customers
create table if not exists public.customers (
  id text primary key,
  name text not null unique,
  type text not null default 'Business',
  company text not null default '',
  first text not null default '',
  last text not null default '',
  phone text not null default '',
  work_code text not null default '+91',
  work text not null default '',
  mobile_code text not null default '+91',
  mobile text not null default '',
  email text not null default '',
  state text not null default '',
  address text not null default '',
  gst_treatment text not null default '',
  gstin text not null default '',
  tax_pref text not null default 'Taxable',
  pan text not null default '',
  terms text not null default '',
  opening numeric not null default 0,
  source text not null default '',
  owner text not null default '',
  prospect boolean not null default false,
  billing jsonb not null default '{}'::jsonb,
  shipping jsonb not null default '{}'::jsonb,
  shipping_addrs jsonb not null default '[]'::jsonb,
  pan_card jsonb,
  contacts jsonb not null default '[]'::jsonb,
  custom jsonb not null default '[]'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 5. Quotations & Orders (approved quotations become Orders ORD-xxxx)
create table if not exists public.quotes (
  id text primary key,
  number text not null default '',
  date text not null default '',
  expiry text not null default '',
  shipment text not null default '',
  customer text not null default '',
  owner text not null default '',
  status text not null default 'Draft',
  team text not null default '',
  delivery text not null default '',
  pay_terms text not null default '',
  reference text not null default '',
  subject text not null default '',
  notes text not null default '',
  terms text not null default '',
  discount numeric not null default 0,
  discount_type text not null default 'pct',
  tax_type text not null default 'TDS',
  tax_rate numeric not null default 0,
  adjustment_label text not null default 'Adjustment',
  adjustment numeric not null default 0,
  pay_shot text not null default '',
  lines jsonb not null default '[]'::jsonb,
  prod jsonb,
  bill_to jsonb,
  ship_to jsonb,
  files jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.quotes add column if not exists shipment text not null default '';
alter table public.quotes add column if not exists team text not null default '';
alter table public.quotes add column if not exists delivery text not null default '';
alter table public.quotes add column if not exists pay_terms text not null default '';
alter table public.quotes add column if not exists pay_shot text not null default '';
alter table public.quotes add column if not exists prod jsonb;
create unique index if not exists quotes_number_uq on public.quotes (number) where coalesce(number,'') <> '';

-- 6. Invoices
create table if not exists public.invoices (
  id text primary key,
  number text not null default '',
  date text not null default '',
  due text not null default '',
  customer text not null default '',
  owner text not null default '',
  status text not null default 'Draft',
  pay_status text not null default '',
  pay_terms text not null default '',
  quote text not null default '',
  salesorder text not null default '',
  sample text not null default '',
  reference text not null default '',
  subject text not null default '',
  notes text not null default '',
  terms text not null default '',
  discount numeric not null default 0,
  discount_type text not null default 'pct',
  tax_type text not null default 'TDS',
  tax_rate numeric not null default 0,
  adjustment_label text not null default 'Adjustment',
  adjustment numeric not null default 0,
  remind_on text not null default '',
  remind_time text not null default '',
  remind_reason text not null default '',
  remind_done boolean not null default false,
  rejected jsonb,
  lines jsonb not null default '[]'::jsonb,
  bill_to jsonb,
  ship_to jsonb,
  files jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.invoices add column if not exists quote text not null default '';
create unique index if not exists invoices_number_uq on public.invoices (number) where coalesce(number,'') <> '';

-- 8. Delivery Challans
create table if not exists public.delivery_challans (
  id text primary key,
  number text not null default '',
  date text not null default '',
  customer text not null default '',
  owner text not null default '',
  status text not null default 'To Pack',
  courier text not null default '',
  tracking text not null default '',
  reference text not null default '',
  subject text not null default '',
  notes text not null default '',
  terms text not null default '',
  discount numeric not null default 0,
  discount_type text not null default 'pct',
  tax_type text not null default 'TDS',
  tax_rate numeric not null default 0,
  adjustment_label text not null default 'Adjustment',
  adjustment numeric not null default 0,
  lines jsonb not null default '[]'::jsonb,
  bill_to jsonb,
  ship_to jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists delivery_challans_number_uq on public.delivery_challans (number) where coalesce(number,'') <> '';

-- 9. Sample Orders
create table if not exists public.sample_orders (
  id text primary key,
  number text not null default '',
  date text not null default '',
  shipment text not null default '',
  customer text not null default '',
  owner text not null default '',
  status text not null default 'Pending Approval',
  sample_type text not null default '',
  team text not null default '',
  delivery_status text not null default 'Not Dispatched',
  delivery_type text not null default '',
  delivery text not null default '',
  courier text not null default '',
  tracking text not null default '',
  dispatch_date text not null default '',
  delivery_date text not null default '',
  followup text not null default '',
  followup_time text not null default '',
  call_reason text not null default '',
  delivery_checked boolean not null default false,
  reference text not null default '',
  from_quote text not null default '',
  pay_terms text not null default '',
  subject text not null default '',
  notes text not null default '',
  terms text not null default '',
  discount numeric not null default 0,
  discount_type text not null default 'pct',
  tax_type text not null default 'TDS',
  tax_rate numeric not null default 0,
  adjustment_label text not null default 'Adjustment',
  adjustment numeric not null default 0,
  pay_shot text not null default '',
  lines jsonb not null default '[]'::jsonb,
  prod jsonb,
  approved jsonb,
  rejected jsonb,
  bill_to jsonb,
  ship_to jsonb,
  files jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists sample_orders_number_uq on public.sample_orders (number) where coalesce(number,'') <> '';

-- 10. Sample Invoices
create table if not exists public.sample_invoices (
  id text primary key,
  number text not null default '',
  date text not null default '',
  sample text not null default '',
  customer text not null default '',
  owner text not null default '',
  pay_status text not null default 'Not paid',
  by text not null default '',
  subject text not null default '',
  notes text not null default '',
  terms text not null default '',
  discount numeric not null default 0,
  discount_type text not null default 'pct',
  tax_type text not null default 'TDS',
  tax_rate numeric not null default 0,
  adjustment_label text not null default 'Adjustment',
  adjustment numeric not null default 0,
  lines jsonb not null default '[]'::jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists sample_invoices_number_uq on public.sample_invoices (number) where coalesce(number,'') <> '';

-- 11. Payments Received
create table if not exists public.payments (
  id text primary key,
  number text not null default '',
  date text not null default '',
  time text not null default '',
  invoice text not null default '',
  customer text not null default '',
  amount numeric not null default 0,
  mode text not null default '',
  reference text not null default '',
  notes text not null default '',
  shot text not null default '',
  verified jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.payments add column if not exists time text not null default '';
alter table public.payments add column if not exists notes text not null default '';
alter table public.payments add column if not exists shot text not null default '';
create unique index if not exists payments_number_uq on public.payments (number) where coalesce(number,'') <> '';

-- 12. Credit Notes
create table if not exists public.credit_notes (
  id text primary key,
  number text not null default '',
  date text not null default '',
  invoice text not null default '',
  customer text not null default '',
  amount numeric not null default 0,
  reason text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists credit_notes_number_uq on public.credit_notes (number) where coalesce(number,'') <> '';

-- 13. Reminders
create table if not exists public.reminders (
  id text primary key,
  title text not null default '',
  date text not null default '',
  time text not null default '',
  customer text not null default '',
  phone text not null default '',
  reason text not null default '',
  owner text not null default '',
  done boolean not null default false,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 14. Reminder Call Logs
create table if not exists public.reminder_logs (
  id text primary key,
  kind text not null default '',
  rec_id text not null default '',
  date text not null default '',
  time text not null default '',
  by text not null default '',
  status text not null default '',
  note text not null default '',
  next jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists reminder_logs_rec_idx on public.reminder_logs (kind, rec_id);

-- 15. Production & Dispatch Issues
create table if not exists public.issues (
  id text primary key,
  so_id text not null default '',
  so text not null default '',
  customer text not null default '',
  text text not null default '',
  by text not null default '',
  role text not null default '',
  date text not null default '',
  time text not null default '',
  status text not null default 'Ongoing',
  log jsonb not null default '[]'::jsonb,
  resolution jsonb,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists issues_so_idx on public.issues (so_id);

-- 16. Vendors
create table if not exists public.vendors (
  id text primary key,
  name text not null unique,
  phone text not null default '',
  email text not null default '',
  gstin text not null default '',
  address text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 17. Bills
create table if not exists public.bills (
  id text primary key,
  number text not null default '',
  date text not null default '',
  due text not null default '',
  vendor text not null default '',
  amount numeric not null default 0,
  status text not null default 'Unpaid',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists bills_number_uq on public.bills (number) where coalesce(number,'') <> '';

-- 18. Expenses
create table if not exists public.expenses (
  id text primary key,
  date text not null default '',
  category text not null default '',
  vendor text not null default '',
  amount numeric not null default 0,
  mode text not null default '',
  notes text not null default '',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 19. Company Settings
create table if not exists public.settings (
  id text primary key,
  company text not null default '',
  gstin text not null default '',
  state text not null default '',
  phone text not null default '',
  address text not null default '',
  bank text not null default '',
  discount_limit numeric not null default 10,
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Upgrade: add any column an older database is missing (does nothing on a new one)
alter table public.leads add column if not exists name text not null default '';
alter table public.leads add column if not exists phone text not null default '';
alter table public.leads add column if not exists source text not null default '';
alter table public.leads add column if not exists segment text not null default '';
alter table public.leads add column if not exists stage text not null default 'New';
alter table public.leads add column if not exists reason text not null default '';
alter table public.leads add column if not exists followup text not null default '';
alter table public.leads add column if not exists followup_time text not null default '';
alter table public.leads add column if not exists reminder text not null default '';
alter table public.leads add column if not exists owner text not null default '';
alter table public.leads add column if not exists notes text not null default '';
alter table public.leads add column if not exists amount numeric;
alter table public.leads add column if not exists stage_date text not null default '';
alter table public.leads add column if not exists stage_value numeric;
alter table public.leads add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.leads add column if not exists history jsonb not null default '[]'::jsonb;
alter table public.leads add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.leads add column if not exists updated_at timestamptz not null default now();
alter table public.items add column if not exists name text not null;
alter table public.items add column if not exists type text not null default 'Goods';
alter table public.items add column if not exists unit text not null default '';
alter table public.items add column if not exists hsn text not null default '';
alter table public.items add column if not exists rate numeric not null default 0;
alter table public.items add column if not exists cost numeric not null default 0;
alter table public.items add column if not exists tax numeric not null default 0;
alter table public.items add column if not exists stock numeric;
alter table public.items add column if not exists description text not null default '';
alter table public.items add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.items add column if not exists updated_at timestamptz not null default now();
alter table public.customers add column if not exists name text not null;
alter table public.customers add column if not exists type text not null default 'Business';
alter table public.customers add column if not exists company text not null default '';
alter table public.customers add column if not exists first text not null default '';
alter table public.customers add column if not exists last text not null default '';
alter table public.customers add column if not exists phone text not null default '';
alter table public.customers add column if not exists work_code text not null default '+91';
alter table public.customers add column if not exists work text not null default '';
alter table public.customers add column if not exists mobile_code text not null default '+91';
alter table public.customers add column if not exists mobile text not null default '';
alter table public.customers add column if not exists email text not null default '';
alter table public.customers add column if not exists state text not null default '';
alter table public.customers add column if not exists address text not null default '';
alter table public.customers add column if not exists gst_treatment text not null default '';
alter table public.customers add column if not exists gstin text not null default '';
alter table public.customers add column if not exists tax_pref text not null default 'Taxable';
alter table public.customers add column if not exists pan text not null default '';
alter table public.customers add column if not exists terms text not null default '';
alter table public.customers add column if not exists opening numeric not null default 0;
alter table public.customers add column if not exists source text not null default '';
alter table public.customers add column if not exists owner text not null default '';
alter table public.customers add column if not exists prospect boolean not null default false;
alter table public.customers add column if not exists billing jsonb not null default '{}'::jsonb;
alter table public.customers add column if not exists shipping jsonb not null default '{}'::jsonb;
alter table public.customers add column if not exists shipping_addrs jsonb not null default '[]'::jsonb;
alter table public.customers add column if not exists pan_card jsonb;
alter table public.customers add column if not exists contacts jsonb not null default '[]'::jsonb;
alter table public.customers add column if not exists custom jsonb not null default '[]'::jsonb;
alter table public.customers add column if not exists documents jsonb not null default '[]'::jsonb;
alter table public.customers add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.customers add column if not exists updated_at timestamptz not null default now();
alter table public.quotes add column if not exists number text not null default '';
alter table public.quotes add column if not exists date text not null default '';
alter table public.quotes add column if not exists expiry text not null default '';
alter table public.quotes add column if not exists shipment text not null default '';
alter table public.quotes add column if not exists customer text not null default '';
alter table public.quotes add column if not exists owner text not null default '';
alter table public.quotes add column if not exists status text not null default 'Draft';
alter table public.quotes add column if not exists team text not null default '';
alter table public.quotes add column if not exists delivery text not null default '';
alter table public.quotes add column if not exists pay_terms text not null default '';
alter table public.quotes add column if not exists reference text not null default '';
alter table public.quotes add column if not exists subject text not null default '';
alter table public.quotes add column if not exists notes text not null default '';
alter table public.quotes add column if not exists terms text not null default '';
alter table public.quotes add column if not exists discount numeric not null default 0;
alter table public.quotes add column if not exists discount_type text not null default 'pct';
alter table public.quotes add column if not exists tax_type text not null default 'TDS';
alter table public.quotes add column if not exists tax_rate numeric not null default 0;
alter table public.quotes add column if not exists adjustment_label text not null default 'Adjustment';
alter table public.quotes add column if not exists adjustment numeric not null default 0;
alter table public.quotes add column if not exists pay_shot text not null default '';
alter table public.quotes add column if not exists lines jsonb not null default '[]'::jsonb;
alter table public.quotes add column if not exists prod jsonb;
alter table public.quotes add column if not exists bill_to jsonb;
alter table public.quotes add column if not exists ship_to jsonb;
alter table public.quotes add column if not exists files jsonb not null default '[]'::jsonb;
alter table public.quotes add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.quotes add column if not exists updated_at timestamptz not null default now();
alter table public.invoices add column if not exists number text not null default '';
alter table public.invoices add column if not exists date text not null default '';
alter table public.invoices add column if not exists due text not null default '';
alter table public.invoices add column if not exists customer text not null default '';
alter table public.invoices add column if not exists owner text not null default '';
alter table public.invoices add column if not exists status text not null default 'Draft';
alter table public.invoices add column if not exists pay_status text not null default '';
alter table public.invoices add column if not exists pay_terms text not null default '';
alter table public.invoices add column if not exists quote text not null default '';
alter table public.invoices add column if not exists salesorder text not null default '';
alter table public.invoices add column if not exists sample text not null default '';
alter table public.invoices add column if not exists reference text not null default '';
alter table public.invoices add column if not exists subject text not null default '';
alter table public.invoices add column if not exists notes text not null default '';
alter table public.invoices add column if not exists terms text not null default '';
alter table public.invoices add column if not exists discount numeric not null default 0;
alter table public.invoices add column if not exists discount_type text not null default 'pct';
alter table public.invoices add column if not exists tax_type text not null default 'TDS';
alter table public.invoices add column if not exists tax_rate numeric not null default 0;
alter table public.invoices add column if not exists adjustment_label text not null default 'Adjustment';
alter table public.invoices add column if not exists adjustment numeric not null default 0;
alter table public.invoices add column if not exists remind_on text not null default '';
alter table public.invoices add column if not exists remind_time text not null default '';
alter table public.invoices add column if not exists remind_reason text not null default '';
alter table public.invoices add column if not exists remind_done boolean not null default false;
alter table public.invoices add column if not exists rejected jsonb;
alter table public.invoices add column if not exists lines jsonb not null default '[]'::jsonb;
alter table public.invoices add column if not exists bill_to jsonb;
alter table public.invoices add column if not exists ship_to jsonb;
alter table public.invoices add column if not exists files jsonb not null default '[]'::jsonb;
alter table public.invoices add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.invoices add column if not exists updated_at timestamptz not null default now();
alter table public.delivery_challans add column if not exists number text not null default '';
alter table public.delivery_challans add column if not exists date text not null default '';
alter table public.delivery_challans add column if not exists customer text not null default '';
alter table public.delivery_challans add column if not exists owner text not null default '';
alter table public.delivery_challans add column if not exists status text not null default 'To Pack';
alter table public.delivery_challans add column if not exists courier text not null default '';
alter table public.delivery_challans add column if not exists tracking text not null default '';
alter table public.delivery_challans add column if not exists reference text not null default '';
alter table public.delivery_challans add column if not exists subject text not null default '';
alter table public.delivery_challans add column if not exists notes text not null default '';
alter table public.delivery_challans add column if not exists terms text not null default '';
alter table public.delivery_challans add column if not exists discount numeric not null default 0;
alter table public.delivery_challans add column if not exists discount_type text not null default 'pct';
alter table public.delivery_challans add column if not exists tax_type text not null default 'TDS';
alter table public.delivery_challans add column if not exists tax_rate numeric not null default 0;
alter table public.delivery_challans add column if not exists adjustment_label text not null default 'Adjustment';
alter table public.delivery_challans add column if not exists adjustment numeric not null default 0;
alter table public.delivery_challans add column if not exists lines jsonb not null default '[]'::jsonb;
alter table public.delivery_challans add column if not exists bill_to jsonb;
alter table public.delivery_challans add column if not exists ship_to jsonb;
alter table public.delivery_challans add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.delivery_challans add column if not exists updated_at timestamptz not null default now();
alter table public.sample_orders add column if not exists number text not null default '';
alter table public.sample_orders add column if not exists date text not null default '';
alter table public.sample_orders add column if not exists shipment text not null default '';
alter table public.sample_orders add column if not exists customer text not null default '';
alter table public.sample_orders add column if not exists owner text not null default '';
alter table public.sample_orders add column if not exists status text not null default 'Pending Approval';
alter table public.sample_orders add column if not exists sample_type text not null default '';
alter table public.sample_orders add column if not exists team text not null default '';
alter table public.sample_orders add column if not exists delivery_status text not null default 'Not Dispatched';
alter table public.sample_orders add column if not exists delivery_type text not null default '';
alter table public.sample_orders add column if not exists delivery text not null default '';
alter table public.sample_orders add column if not exists courier text not null default '';
alter table public.sample_orders add column if not exists tracking text not null default '';
alter table public.sample_orders add column if not exists dispatch_date text not null default '';
alter table public.sample_orders add column if not exists delivery_date text not null default '';
alter table public.sample_orders add column if not exists followup text not null default '';
alter table public.sample_orders add column if not exists followup_time text not null default '';
alter table public.sample_orders add column if not exists call_reason text not null default '';
alter table public.sample_orders add column if not exists delivery_checked boolean not null default false;
alter table public.sample_orders add column if not exists reference text not null default '';
alter table public.sample_orders add column if not exists from_quote text not null default '';
alter table public.sample_orders add column if not exists pay_terms text not null default '';
alter table public.sample_orders add column if not exists subject text not null default '';
alter table public.sample_orders add column if not exists notes text not null default '';
alter table public.sample_orders add column if not exists terms text not null default '';
alter table public.sample_orders add column if not exists discount numeric not null default 0;
alter table public.sample_orders add column if not exists discount_type text not null default 'pct';
alter table public.sample_orders add column if not exists tax_type text not null default 'TDS';
alter table public.sample_orders add column if not exists tax_rate numeric not null default 0;
alter table public.sample_orders add column if not exists adjustment_label text not null default 'Adjustment';
alter table public.sample_orders add column if not exists adjustment numeric not null default 0;
alter table public.sample_orders add column if not exists pay_shot text not null default '';
alter table public.sample_orders add column if not exists lines jsonb not null default '[]'::jsonb;
alter table public.sample_orders add column if not exists prod jsonb;
alter table public.sample_orders add column if not exists approved jsonb;
alter table public.sample_orders add column if not exists rejected jsonb;
alter table public.sample_orders add column if not exists bill_to jsonb;
alter table public.sample_orders add column if not exists ship_to jsonb;
alter table public.sample_orders add column if not exists files jsonb not null default '[]'::jsonb;
alter table public.sample_orders add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.sample_orders add column if not exists updated_at timestamptz not null default now();
alter table public.sample_invoices add column if not exists number text not null default '';
alter table public.sample_invoices add column if not exists date text not null default '';
alter table public.sample_invoices add column if not exists sample text not null default '';
alter table public.sample_invoices add column if not exists customer text not null default '';
alter table public.sample_invoices add column if not exists owner text not null default '';
alter table public.sample_invoices add column if not exists pay_status text not null default 'Not paid';
alter table public.sample_invoices add column if not exists by text not null default '';
alter table public.sample_invoices add column if not exists subject text not null default '';
alter table public.sample_invoices add column if not exists notes text not null default '';
alter table public.sample_invoices add column if not exists terms text not null default '';
alter table public.sample_invoices add column if not exists discount numeric not null default 0;
alter table public.sample_invoices add column if not exists discount_type text not null default 'pct';
alter table public.sample_invoices add column if not exists tax_type text not null default 'TDS';
alter table public.sample_invoices add column if not exists tax_rate numeric not null default 0;
alter table public.sample_invoices add column if not exists adjustment_label text not null default 'Adjustment';
alter table public.sample_invoices add column if not exists adjustment numeric not null default 0;
alter table public.sample_invoices add column if not exists lines jsonb not null default '[]'::jsonb;
alter table public.sample_invoices add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.sample_invoices add column if not exists updated_at timestamptz not null default now();
alter table public.payments add column if not exists number text not null default '';
alter table public.payments add column if not exists date text not null default '';
alter table public.payments add column if not exists time text not null default '';
alter table public.payments add column if not exists invoice text not null default '';
alter table public.payments add column if not exists customer text not null default '';
alter table public.payments add column if not exists amount numeric not null default 0;
alter table public.payments add column if not exists mode text not null default '';
alter table public.payments add column if not exists reference text not null default '';
alter table public.payments add column if not exists notes text not null default '';
alter table public.payments add column if not exists shot text not null default '';
alter table public.payments add column if not exists verified jsonb;
alter table public.payments add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.payments add column if not exists updated_at timestamptz not null default now();
alter table public.credit_notes add column if not exists number text not null default '';
alter table public.credit_notes add column if not exists date text not null default '';
alter table public.credit_notes add column if not exists invoice text not null default '';
alter table public.credit_notes add column if not exists customer text not null default '';
alter table public.credit_notes add column if not exists amount numeric not null default 0;
alter table public.credit_notes add column if not exists reason text not null default '';
alter table public.credit_notes add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.credit_notes add column if not exists updated_at timestamptz not null default now();
alter table public.reminders add column if not exists title text not null default '';
alter table public.reminders add column if not exists date text not null default '';
alter table public.reminders add column if not exists time text not null default '';
alter table public.reminders add column if not exists customer text not null default '';
alter table public.reminders add column if not exists phone text not null default '';
alter table public.reminders add column if not exists reason text not null default '';
alter table public.reminders add column if not exists owner text not null default '';
alter table public.reminders add column if not exists done boolean not null default false;
alter table public.reminders add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.reminders add column if not exists updated_at timestamptz not null default now();
alter table public.reminder_logs add column if not exists kind text not null default '';
alter table public.reminder_logs add column if not exists rec_id text not null default '';
alter table public.reminder_logs add column if not exists date text not null default '';
alter table public.reminder_logs add column if not exists time text not null default '';
alter table public.reminder_logs add column if not exists by text not null default '';
alter table public.reminder_logs add column if not exists status text not null default '';
alter table public.reminder_logs add column if not exists note text not null default '';
alter table public.reminder_logs add column if not exists next jsonb;
alter table public.reminder_logs add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.reminder_logs add column if not exists updated_at timestamptz not null default now();
alter table public.issues add column if not exists so_id text not null default '';
alter table public.issues add column if not exists so text not null default '';
alter table public.issues add column if not exists customer text not null default '';
alter table public.issues add column if not exists text text not null default '';
alter table public.issues add column if not exists by text not null default '';
alter table public.issues add column if not exists role text not null default '';
alter table public.issues add column if not exists date text not null default '';
alter table public.issues add column if not exists time text not null default '';
alter table public.issues add column if not exists status text not null default 'Ongoing';
alter table public.issues add column if not exists log jsonb not null default '[]'::jsonb;
alter table public.issues add column if not exists resolution jsonb;
alter table public.issues add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.issues add column if not exists updated_at timestamptz not null default now();
alter table public.vendors add column if not exists name text not null;
alter table public.vendors add column if not exists phone text not null default '';
alter table public.vendors add column if not exists email text not null default '';
alter table public.vendors add column if not exists gstin text not null default '';
alter table public.vendors add column if not exists address text not null default '';
alter table public.vendors add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.vendors add column if not exists updated_at timestamptz not null default now();
alter table public.bills add column if not exists number text not null default '';
alter table public.bills add column if not exists date text not null default '';
alter table public.bills add column if not exists due text not null default '';
alter table public.bills add column if not exists vendor text not null default '';
alter table public.bills add column if not exists amount numeric not null default 0;
alter table public.bills add column if not exists status text not null default 'Unpaid';
alter table public.bills add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.bills add column if not exists updated_at timestamptz not null default now();
alter table public.expenses add column if not exists date text not null default '';
alter table public.expenses add column if not exists category text not null default '';
alter table public.expenses add column if not exists vendor text not null default '';
alter table public.expenses add column if not exists amount numeric not null default 0;
alter table public.expenses add column if not exists mode text not null default '';
alter table public.expenses add column if not exists notes text not null default '';
alter table public.expenses add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.expenses add column if not exists updated_at timestamptz not null default now();
alter table public.settings add column if not exists company text not null default '';
alter table public.settings add column if not exists gstin text not null default '';
alter table public.settings add column if not exists state text not null default '';
alter table public.settings add column if not exists phone text not null default '';
alter table public.settings add column if not exists address text not null default '';
alter table public.settings add column if not exists bank text not null default '';
alter table public.settings add column if not exists discount_limit numeric not null default 10;
alter table public.settings add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.settings add column if not exists updated_at timestamptz not null default now();

-- Security helper schema & RLS functions
create schema if not exists private;

create or replace function private.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() and status = 'Active' $$;

create or replace function private.my_name() returns text language sql stable security definer set search_path = '' as
$$ select name from public.profiles where id = auth.uid() and status = 'Active' $$;

create or replace function private.my_invoice(num text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.invoices where number = num and owner = private.my_name()) $$;

-- Same role permissions as the CRM screens
-- Sales can create/edit/send Quotes before approval, and only view once approved into an Order.
drop function if exists private.allowed_table(text, text, text, boolean);
create or replace function private.allowed_table(tbl text, rec_owner text, rec_status text, rec_invoice text, writing boolean) returns boolean
language sql stable security definer set search_path = '' as
$$
  select coalesce(case private.my_role()
    when 'Super Admin' then true
    when 'Admin' then true
    when 'Sales Manager' then
      (not writing and tbl in ('quotes','items','settings','invoices','delivery_challans','payments','sample_invoices'))
      or tbl in ('leads','customers','sample_orders','reminders','reminder_logs','issues')
      or (writing and tbl = 'quotes')
    when 'Sales Executive' then
      (not writing and tbl in ('items','settings'))
      or tbl in ('issues','reminder_logs')
      or (tbl in ('leads','customers','sample_orders','reminders') and rec_owner = private.my_name())
      or (not writing and tbl = 'quotes' and rec_owner = private.my_name())
      or (writing and tbl = 'quotes' and rec_owner = private.my_name())
      or (not writing and tbl in ('invoices','delivery_challans','sample_invoices') and rec_owner = private.my_name())
      or (not writing and tbl = 'payments' and private.my_invoice(rec_invoice))
    when 'Marketing' then
      tbl in ('leads','sample_orders','reminders','reminder_logs','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Order Dispatch' then
      tbl in ('delivery_challans','quotes','sample_orders','reminders','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Operations' then
      tbl in ('quotes','delivery_challans','sample_orders','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Sample Head' then
      tbl in ('sample_orders','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Sion Dispatch' then
      tbl in ('sample_orders','quotes','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Mahim Dispatch' then
      tbl in ('sample_orders','quotes','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Bhiwandi Dispatch' then
      tbl in ('sample_orders','quotes','issues')
      or (not writing and tbl in ('items','settings','customers'))
    when 'Accounts' then
      tbl in ('invoices','payments','credit_notes','vendors','bills','expenses','reminders','reminder_logs','sample_orders','sample_invoices','quotes','issues')
      or (not writing and tbl in ('items','settings','customers','delivery_challans'))
  end, false)
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- Profiles RLS
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

drop policy if exists "staff see profiles" on public.profiles;
create policy "staff see profiles" on public.profiles for select to authenticated
  using (private.my_role() is not null or id = auth.uid());

drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles" on public.profiles for all to authenticated
  using (private.my_role() = 'Super Admin' or (private.my_role() = 'Admin' and role <> 'Super Admin'))
  with check (private.my_role() = 'Super Admin' or (private.my_role() = 'Admin' and role <> 'Super Admin'));

-- Apply RLS & policies to every CRM data table
do $$
declare
  t text;
  owner_expr text;
  status_expr text;
  inv_expr text;
begin
  foreach t in array array[
    'leads','items','customers','quotes','invoices',
    'delivery_challans','sample_orders','sample_invoices','payments',
    'credit_notes','reminders','reminder_logs','issues','vendors',
    'bills','expenses','settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    owner_expr := case when t in ('leads','customers','quotes','invoices','delivery_challans','sample_orders','sample_invoices','reminders') then 'owner' else '''''' end;
    status_expr := case when t = 'quotes' then 'status' else '''''' end;
    inv_expr := case when t = 'payments' then 'invoice' else '''''' end;

    execute format('drop policy if exists "read" on public.%I', t);
    execute format('create policy "read" on public.%I for select to authenticated using (private.allowed_table(%L, %s, %s, %s, false))', t, t, owner_expr, status_expr, inv_expr);

    execute format('drop policy if exists "add" on public.%I', t);
    execute format('create policy "add" on public.%I for insert to authenticated with check (private.allowed_table(%L, %s, %s, %s, true))', t, t, owner_expr, status_expr, inv_expr);

    execute format('drop policy if exists "edit" on public.%I', t);
    execute format('create policy "edit" on public.%I for update to authenticated using (private.allowed_table(%L, %s, %s, %s, true)) with check (private.allowed_table(%L, %s, %s, %s, true))', t, t, owner_expr, status_expr, inv_expr, t, owner_expr, status_expr, inv_expr);

    execute format('drop policy if exists "delete" on public.%I', t);
    execute format('create policy "delete" on public.%I for delete to authenticated using (private.my_role() in (''Super Admin'',''Admin''))', t);
  end loop;
end $$;

-- Sales: change a quotation only before approval. On an approved order they may only add a payment request.
create or replace function private.guard_quote() returns trigger language plpgsql security definer set search_path = '' as
$$
declare
  open_states text[] := array['Draft','Sent','Rejected','Sent for Approval','Declined'];
begin
  if coalesce(private.my_role(), '') not in ('Sales Executive','Sales Manager') then return new; end if;
  if tg_op = 'INSERT' then
    -- the app saves with "insert or update": an existing row is checked by the update branch
    if exists (select 1 from public.quotes where id = new.id) or new.status = any(open_states) then return new; end if;
    raise exception 'Sales cannot create an approved order';
  end if;
  if old.status = any(open_states) and new.status = any(open_states) then return new; end if;
  if (to_jsonb(new) - 'prod' - 'updated_at') is distinct from (to_jsonb(old) - 'prod' - 'updated_at')
     or (coalesce(new.prod, '{}'::jsonb) - 'payReqs') is distinct from (coalesce(old.prod, '{}'::jsonb) - 'payReqs') then
    raise exception 'This order is already approved. Sales can only record a payment for approval.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(new.prod->'payReqs', '[]'::jsonb)) as n(r)
    where n.r->>'status' is distinct from 'pending'
      and not coalesce(old.prod->'payReqs', '[]'::jsonb) @> jsonb_build_array(n.r)
  ) then
    raise exception 'Only Operations or an Admin can approve a payment';
  end if;
  return new;
end
$$;
drop trigger if exists guard_quote on public.quotes;
create trigger guard_quote before insert or update on public.quotes for each row execute function private.guard_quote();

-- Tasks assigned from the dashboard: whoever it is given to can see it and mark it done, whatever their role
drop policy if exists "own tasks read" on public.reminders;
create policy "own tasks read" on public.reminders for select to authenticated using (owner = private.my_name());
drop policy if exists "own tasks add" on public.reminders;
create policy "own tasks add" on public.reminders for insert to authenticated with check (owner = private.my_name());
drop policy if exists "own tasks edit" on public.reminders;
create policy "own tasks edit" on public.reminders for update to authenticated using (owner = private.my_name()) with check (owner = private.my_name());
drop policy if exists "own logs read" on public.reminder_logs;
create policy "own logs read" on public.reminder_logs for select to authenticated using (by = private.my_name());
drop policy if exists "own logs add" on public.reminder_logs;
create policy "own logs add" on public.reminder_logs for insert to authenticated with check (by = private.my_name());

-- FIRST LOGIN (new project only): create your user in Supabase > Authentication > Users,
-- then run the two lines below with that email and your name.
-- insert into public.profiles (id, name, role)
--   select id, 'Your Name', 'Super Admin' from auth.users where email = 'you@example.com';

-- Optional: if upgrading from earlier versions, remove unused tables:
-- drop table if exists public.sales_orders;
-- drop table if exists public.records;
