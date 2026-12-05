-- Phase 1: set up a new account automatically.
--   auth.users insert  -> create the profile
--   profiles insert    -> add the default categories and payment methods

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(split_part(new.email, '@', 1), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.seed_new_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, icon, color, sort_order)
  select new.id, d.name, d.icon, d.color, d.ord
  from (values
    ('Food & Dining', '🍜', '#e8590c', 1),
    ('Groceries', '🛒', '#2f9e44', 2),
    ('Transport', '🚇', '#1971c2', 3),
    ('Housing', '🏠', '#7048e8', 4),
    ('Utilities', '💡', '#f59f00', 5),
    ('Shopping', '🛍️', '#d6336c', 6),
    ('Health', '🩺', '#e03131', 7),
    ('Pets', '🐾', '#a0522d', 8),
    ('Entertainment', '🎬', '#ae3ec9', 9),
    ('Travel', '✈️', '#0c8599', 10),
    ('Subscriptions', '🔁', '#5c7cfa', 11),
    ('Insurance', '🛡️', '#495057', 12),
    ('Gifts', '🎁', '#f06595', 13),
    ('Others', '🏷️', '#868e96', 14)
  ) as d(name, icon, color, ord);

  insert into public.payment_methods (user_id, name, kind, sort_order)
  values
    (new.id, 'Cash', 'cash', 1),
    (new.id, 'PayNow', 'paynow', 2),
    (new.id, 'Debit Card', 'debit', 3),
    (new.id, 'Credit Card', 'credit', 4);
  return new;
end;
$$;

create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.seed_new_profile();

-- These run only from the triggers, never directly by users.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.seed_new_profile() from public, anon, authenticated;
