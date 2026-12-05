-- Phase 3: totals for budgets and the dashboard, added up in the database.
-- security invoker: they run with the signed-in user's rights, so Row Level
-- Security still limits them to that user's own transactions.

-- Spending per category per calendar month between two dates (inclusive).
create or replace function public.category_month_spend(p_from date, p_to date)
returns table (category_id uuid, month date, total numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.category_id, date_trunc('month', t.txn_date)::date as month, sum(t.amount) as total
  from public.transactions t
  where t.txn_date between p_from and p_to
  group by t.category_id, date_trunc('month', t.txn_date)
$$;

-- Total spending between two dates (inclusive).
create or replace function public.spend_between(p_from date, p_to date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(t.amount), 0)
  from public.transactions t
  where t.txn_date between p_from and p_to
$$;

revoke execute on function public.category_month_spend(date, date) from public, anon;
revoke execute on function public.spend_between(date, date) from public, anon;
grant execute on function public.category_month_spend(date, date) to authenticated;
grant execute on function public.spend_between(date, date) to authenticated;
