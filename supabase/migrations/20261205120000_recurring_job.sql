-- Phase 4: recurring expenses.
--
-- Every day at 00:05 Singapore time (16:05 UTC), pg_cron calls the
-- post-recurring Edge Function, which adds the expenses that are due. The
-- function's address and a shared secret are read from Supabase Vault, so no
-- secret lives in this file. Until they are added (see the README) the job
-- does nothing.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.run_post_recurring()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    raise notice 'post-recurring: project_url or cron_secret is missing from Vault, skipping';
    return null;
  end if;
  return net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/post-recurring',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function private.run_post_recurring() from public, anon, authenticated;

select cron.schedule('post-recurring', '5 16 * * *', 'select private.run_post_recurring()');

-- The last date each rule posted an expense, for the Recurring screen and for
-- working out the next date after an edit or a resume.
create view public.recurring_last_posted
with (security_invoker = true)
as
select recurring_rule_id, max(txn_date) as last_posted, count(*)::int as times_posted
from public.transactions
where recurring_rule_id is not null
group by recurring_rule_id;

revoke all on public.recurring_last_posted from anon;
grant select on public.recurring_last_posted to authenticated;
