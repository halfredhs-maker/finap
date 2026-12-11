-- Private schema for internal trigger functions (not exposed via Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Shared updated_at trigger function
create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;

-- 1. User profiles (linked 1:1 to Supabase Auth users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function private.set_updated_at();

-- 2. Categories
create table public.categories (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('EXPENSE', 'INCOME', 'BOTH')),
  icon_key text not null default 'category',
  color text not null default '#64748B',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_user_id_sort_idx
  on public.categories (user_id, sort_order, id);

alter table public.categories enable row level security;

create policy "Users can view own categories"
  on public.categories for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own categories"
  on public.categories for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own categories"
  on public.categories for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own categories"
  on public.categories for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger categories_set_updated_at
  before update on public.categories
  for each row
  execute function private.set_updated_at();

-- 3. Transactions
create table public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id bigint not null references public.categories(id) on delete restrict,
  type text not null check (type in ('EXPENSE', 'INCOME')),
  amount_cents bigint not null check (amount_cents > 0),
  note text not null default '',
  occurred_on date not null,
  is_pending boolean not null default false,
  is_recurring boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index transactions_user_occurred_on_idx
  on public.transactions (user_id, occurred_on desc, id desc);

create index transactions_category_id_idx
  on public.transactions (category_id);

alter table public.transactions enable row level security;

create policy "Users can view own transactions"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own transactions"
  on public.transactions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "Users can update own transactions"
  on public.transactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "Users can delete own transactions"
  on public.transactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row
  execute function private.set_updated_at();

-- 4. Expense Limits
create table public.expense_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id bigint not null references public.categories(id) on delete cascade,
  limit_cents bigint not null check (limit_cents > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expense_limits_user_category_unique unique (user_id, category_id)
);

create index expense_limits_category_id_idx
  on public.expense_limits (category_id);

alter table public.expense_limits enable row level security;

create policy "Users can view own expense limits"
  on public.expense_limits for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own expense limits"
  on public.expense_limits for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "Users can update own expense limits"
  on public.expense_limits for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = (select auth.uid())
    )
  );

create policy "Users can delete own expense limits"
  on public.expense_limits for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger expense_limits_set_updated_at
  before update on public.expense_limits
  for each row
  execute function private.set_updated_at();

-- 5. Auto-provision profile + default categories when a new Supabase Auth user is created
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(new.email, 'Usuário'), '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, type, icon_key, color, sort_order)
  values
    (new.id, 'Comida', 'EXPENSE', 'restaurant', '#E55353', 1),
    (new.id, 'Transporte', 'EXPENSE', 'bus', '#F08C34', 2),
    (new.id, 'Moradia', 'EXPENSE', 'home', '#8B5CF6', 3),
    (new.id, 'Roupas', 'EXPENSE', 'clothes', '#0EA5E9', 4),
    (new.id, 'Lazer', 'EXPENSE', 'ticket', '#EC4899', 5),
    (new.id, 'Saúde', 'EXPENSE', 'health', '#14B8A6', 6),
    (new.id, 'Educação', 'EXPENSE', 'school', '#6366F1', 7),
    (new.id, 'Compras', 'EXPENSE', 'bag', '#D97706', 8),
    (new.id, 'Internet', 'EXPENSE', 'bolt', '#2855C7', 9),
    (new.id, 'Salário', 'INCOME', 'wallet', '#16A34A', 10),
    (new.id, 'Freelance', 'INCOME', 'work', '#22C55E', 11),
    (new.id, 'Outros', 'BOTH', 'category', '#64748B', 12);

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
