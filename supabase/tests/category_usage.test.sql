-- category_usage view: counts only the signed-in user's own transactions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'alice@example.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'bob@example.com', 'authenticated', 'authenticated');

insert into public.transactions (user_id, category_id, txn_date, amount)
select u.id, c.id, current_date, 5
from (values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid), ('bbbbbbbb-0000-0000-0000-000000000002'::uuid)) u(id)
join public.categories c on c.user_id = u.id and c.name = 'Groceries'
cross join generate_series(1, 3);
-- An old one that falls outside the 90-day window.
insert into public.transactions (user_id, category_id, txn_date, amount)
select user_id, id, current_date - 200, 5 from public.categories
where user_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Transport';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select count(*)::int from public.category_usage), 1, 'Alice sees usage for her own categories only');
select is((select use_count from public.category_usage), 3, 'and it counts her 3 recent transactions');
select is((select count(*)::int from public.category_usage cu join public.categories c on c.id = cu.category_id
  where c.name = 'Transport'), 0, 'transactions older than 90 days are not counted');

reset role;
select * from finish();
rollback;
