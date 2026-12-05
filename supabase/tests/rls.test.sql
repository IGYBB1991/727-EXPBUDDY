-- Row Level Security tests: proves user A cannot read or change user B's data.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Two made-up users. Creating them also runs the new-account triggers.
insert into auth.users (id, email, aud, role)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'alice@example.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'bob@example.com', 'authenticated', 'authenticated');

-- ---- New-account setup ----------------------------------------------------
select is((select count(*)::int from public.profiles
  where id in ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002')),
  2, 'each new user gets a profile');
select is((select count(*)::int from public.categories where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  14, 'each new user gets the 14 default categories');
select is((select count(*)::int from public.payment_methods where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  4, 'each new user gets the 4 default payment methods');
select is((select display_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'alice', 'display name starts as the part of the email before @');

-- Give Bob some data, written as the database owner.
insert into public.transactions (user_id, category_id, txn_date, amount, note)
select 'bbbbbbbb-0000-0000-0000-000000000002', id, '2026-12-01', 12.50, 'bob lunch'
from public.categories where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Food & Dining';
insert into public.budgets (user_id, category_id, amount, effective_from)
select 'bbbbbbbb-0000-0000-0000-000000000002', id, 400, '2026-12-01'
from public.categories where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Food & Dining';
insert into public.recurring_rules (user_id, amount, category_id, frequency, start_date, next_run_date)
select 'bbbbbbbb-0000-0000-0000-000000000002', 15.98, id, 'month', '2026-12-01', '2027-01-01'
from public.categories where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Subscriptions';

select set_config('test.bob_category',
  (select id::text from public.categories where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' limit 1), true);

-- ---- Act as Alice ---------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'Alice sees only her own profile');
select is((select count(*)::int from public.categories), 14, 'Alice sees only her own categories');
select is((select count(*)::int from public.payment_methods), 4, 'Alice sees only her own payment methods');
select is((select count(*)::int from public.transactions), 0, 'Alice cannot see Bob''s transactions');
select is((select count(*)::int from public.budgets), 0, 'Alice cannot see Bob''s budgets');
select is((select count(*)::int from public.recurring_rules), 0, 'Alice cannot see Bob''s recurring rules');

-- Changing Bob's rows silently affects nothing.
update public.categories set name = 'hacked' where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.transactions set amount = 1 where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
delete from public.transactions where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
delete from public.budgets where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.profiles set display_name = 'hacked' where id = 'bbbbbbbb-0000-0000-0000-000000000002';

-- Writing a row that claims to be Bob's is refused.
select throws_ok(
  $$ insert into public.categories (user_id, name) values ('bbbbbbbb-0000-0000-0000-000000000002', 'sneaky') $$,
  '42501', null, 'Alice cannot add a category to Bob''s account');
select throws_ok(
  $$ insert into public.transactions (user_id, category_id, txn_date, amount)
     select 'bbbbbbbb-0000-0000-0000-000000000002', id, '2026-12-02', 1 from public.categories limit 1 $$,
  '42501', null, 'Alice cannot add a transaction to Bob''s account');

-- Using one of Bob's categories for her own expense is refused too.
select throws_ok(
  format($$ insert into public.transactions (category_id, txn_date, amount) values (%L, '2026-12-02', 5) $$,
    current_setting('test.bob_category')),
  '23503', null, 'Alice cannot file her expense under one of Bob''s categories');

-- Her own expense works, with user_id filled in automatically.
select lives_ok(
  $$ insert into public.transactions (category_id, txn_date, amount, note)
     select id, '2026-12-03', 8.20, 'alice coffee' from public.categories where name = 'Food & Dining' $$,
  'Alice can add her own transaction');
select is((select count(*)::int from public.transactions), 1, 'Alice now sees exactly her one transaction');

-- Archive rule: a category with transactions cannot be deleted.
select throws_ok(
  $$ delete from public.categories where name = 'Food & Dining' $$,
  '23503', null, 'a category in use cannot be deleted (archive it instead)');
select lives_ok($$ delete from public.categories where name = 'Pets' $$, 'an unused category can be deleted');

-- ---- Back to the owner to confirm Bob's data is untouched ----------------
reset role;
select is((select count(*)::int from public.transactions where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'),
  1, 'Bob''s transaction still exists');
select is((select amount from public.transactions where note = 'bob lunch'), 12.50::numeric, 'and is unchanged');
select is((select count(*)::int from public.budgets where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'),
  1, 'Bob''s budget still exists');
select is((select count(*)::int from public.categories where name = 'hacked'), 0, 'Bob''s categories unchanged');
select is((select display_name from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'),
  'bob', 'Bob''s profile unchanged');

-- ---- Signed-out visitors see nothing --------------------------------------
set local role anon;
select throws_ok($$ select count(*) from public.transactions $$, '42501', null, 'signed-out visitors cannot read transactions');
select throws_ok($$ select count(*) from public.categories $$, '42501', null, 'signed-out visitors cannot read categories');
reset role;

select * from finish();
rollback;
