-- Run once in Supabase (SQL editor): tells open screens at once when something changes.
-- Safe to run again. Tables you have not created yet are skipped. Row level security still applies.
do $$
declare t text;
begin
  foreach t in array array['leads', 'items', 'customers', 'quotes', 'invoices', 'delivery_challans', 'sample_orders', 'sample_invoices', 'payments', 'credit_notes', 'reminders', 'reminder_logs', 'issues', 'vendors', 'bills', 'expenses', 'stock_moves', 'purchases', 'attendance', 'payslips', 'faces', 'att_requests', 'settings', 'profiles']
  loop
    if to_regclass('public.' || t) is not null
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t)
    then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
