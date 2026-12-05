begin;
select plan(8);

select has_extension('pg_cron');
select has_extension('pg_net');

select results_eq(
  $$ select schedule, command from cron.job where jobname = 'post-recurring' $$,
  $$ values ('5 16 * * *'::text, 'select private.run_post_recurring()'::text) $$,
  'the daily job runs at 00:05 Singapore time'
);

select ok(
  not has_function_privilege('authenticated', 'private.run_post_recurring()', 'execute')
  and not has_function_privilege('anon', 'private.run_post_recurring()', 'execute'),
  'signed-in users and visitors cannot trigger the job'
);

-- Without the Vault secrets the job does nothing (removed here, and put back
-- by the rollback at the end).
delete from vault.secrets where name in ('project_url', 'cron_secret');
select is(private.run_post_recurring(), null, 'skips quietly until the Vault secrets are set');

-- Set up a user with a rule.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'rec@example.com');
insert into public.recurring_rules (id, user_id, amount, category_id, frequency, start_date, next_run_date)
select '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 19.98, id, 'month', '2026-01-08', '2026-12-08'
from public.categories where user_id = '00000000-0000-0000-0000-0000000000c1' and name = 'Subscriptions';

insert into public.transactions (user_id, category_id, txn_date, amount, recurring_rule_id)
select user_id, category_id, '2026-11-08', amount, id from public.recurring_rules where id = '00000000-0000-0000-0000-0000000000d1';

select throws_ok(
  $$ insert into public.transactions (user_id, category_id, txn_date, amount, recurring_rule_id)
     select user_id, category_id, '2026-11-08', amount, id from public.recurring_rules
     where id = '00000000-0000-0000-0000-0000000000d1' $$,
  '23505',
  null,
  'a rule can never post twice for the same date'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select results_eq(
  $$ select last_posted, times_posted from public.recurring_last_posted $$,
  $$ values ('2026-11-08'::date, 1) $$,
  'the owner sees when the rule last posted'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select is_empty($$ select * from public.recurring_last_posted $$, 'other users see nothing');

select * from finish();
rollback;
