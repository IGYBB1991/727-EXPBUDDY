-- Phase 2: how often each category was used recently, so the quick-add sheet
-- can show the most-used ones first. security_invoker makes the view run with
-- the signed-in user's rights, so Row Level Security still applies.
create view public.category_usage
with (security_invoker = true)
as
select
  t.user_id,
  t.category_id,
  count(*)::integer as use_count,
  max(t.txn_date) as last_used
from public.transactions t
where t.txn_date >= current_date - 90
group by t.user_id, t.category_id;

revoke all on public.category_usage from anon;
grant select on public.category_usage to authenticated;
