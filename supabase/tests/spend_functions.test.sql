-- Spend functions: correct totals, and only ever the signed-in user's data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'alice@example.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'bob@example.com', 'authenticated', 'authenticated');

insert into public.transactions (user_id, category_id, txn_date, amount)
select c.user_id, c.id, d.dt, d.amt
from public.categories c
cross join (values ('2026-11-30'::date, 10.10), ('2026-12-01'::date, 20.20), ('2026-12-05'::date, 0.05)) d(dt, amt)
where c.name = 'Groceries';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.spend_between('2026-12-01', '2026-12-31'), 20.25::numeric, 'adds up only Alice''s December spending');
select is(public.spend_between('2026-11-01', '2026-12-31'), 30.35::numeric, 'covers a two-month range');
select is((select count(*)::int from public.category_month_spend('2026-11-01', '2026-12-31')), 2, 'one row per category per month');
select is((select total from public.category_month_spend('2026-11-01', '2026-12-31') where month = '2026-12-01'),
  20.25::numeric, 'December total per category');

reset role;
set local role anon;
select throws_ok($$ select public.spend_between('2026-12-01', '2026-12-31') $$, '42501', null, 'signed-out visitors cannot call it');
reset role;

select * from finish();
rollback;
