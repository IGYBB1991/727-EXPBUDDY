-- Phase 1: all tables for the expense & budget tracker.
-- Money is numeric(14,2), never a float. Every table has Row Level Security
-- so a signed-in user can only see and change their own rows.

-- Keeps updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per user, same id as auth.users.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories: archived instead of deleted once transactions use them
-- (the restrict foreign keys below stop a delete that would orphan rows).
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  icon text not null default '🏷️' check (char_length(icon) <= 16),
  color text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets other tables check that a category belongs to the same user.
  unique (id, user_id)
);
create unique index categories_user_name_key on public.categories (user_id, lower(btrim(name)));
create index categories_user_order_idx on public.categories (user_id, sort_order);

-- ---------------------------------------------------------------------------
-- payment_methods
-- ---------------------------------------------------------------------------
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null default 'other'
    check (kind in ('cash', 'debit', 'credit', 'paynow', 'ewallet', 'other')),
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index payment_methods_user_name_key on public.payment_methods (user_id, lower(btrim(name)));

-- ---------------------------------------------------------------------------
-- recurring_rules: "every N days/weeks/months/years".
--   weekly = ('week', 1), monthly = ('month', 1), yearly = ('year', 1),
--   custom = ('day', N) or ('month', N).
-- ---------------------------------------------------------------------------
create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  category_id uuid not null,
  payment_method_id uuid,
  note text check (char_length(note) <= 200),
  frequency text not null check (frequency in ('day', 'week', 'month', 'year')),
  interval_n integer not null default 1 check (interval_n between 1 and 365),
  start_date date not null,
  end_date date check (end_date is null or end_date >= start_date),
  next_run_date date not null,
  mode text not null default 'auto' check (mode in ('auto', 'remind')),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  foreign key (payment_method_id, user_id) references public.payment_methods (id, user_id) on delete restrict
);
create index recurring_rules_due_idx on public.recurring_rules (next_run_date) where not paused;

-- ---------------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category_id uuid not null,
  payment_method_id uuid,
  txn_date date not null,
  amount numeric(14, 2) not null check (amount > 0),
  note text check (char_length(note) <= 200),
  recurring_rule_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  foreign key (payment_method_id, user_id) references public.payment_methods (id, user_id) on delete restrict,
  -- Deleting a rule keeps the expenses it already posted.
  foreign key (recurring_rule_id, user_id) references public.recurring_rules (id, user_id)
    on delete set null (recurring_rule_id),
  -- A rule can post at most one expense per date, so the daily job can never
  -- double-post.
  unique (recurring_rule_id, txn_date)
);
create index transactions_user_date_idx on public.transactions (user_id, txn_date desc);
create index transactions_user_category_date_idx on public.transactions (user_id, category_id, txn_date);
create index transactions_rule_idx on public.transactions (recurring_rule_id);

-- ---------------------------------------------------------------------------
-- budgets: a monthly limit that applies from effective_from (first day of a
-- month) until a later row for the same category replaces it.
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category_id uuid not null,
  amount numeric(14, 2) not null check (amount >= 0),
  rollover boolean not null default false,
  effective_from date not null check (extract(day from effective_from) = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, effective_from),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

-- updated_at triggers
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger payment_methods_updated_at before update on public.payment_methods
  for each row execute function public.set_updated_at();
create trigger recurring_rules_updated_at before update on public.recurring_rules
  for each row execute function public.set_updated_at();
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();
create trigger budgets_updated_at before update on public.budgets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: own rows only.
-- (select auth.uid()) is evaluated once per query, which keeps it fast.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.payment_methods enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;

create policy "own profile: select" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Profiles are created by the sign-up trigger and removed with the account.

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'payment_methods', 'recurring_rules', 'transactions', 'budgets'] loop
    execute format(
      'create policy "own rows: select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- Signed-out visitors get nothing at all.
revoke all on all tables in schema public from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on
  public.categories, public.payment_methods, public.recurring_rules, public.transactions, public.budgets
  to authenticated;
