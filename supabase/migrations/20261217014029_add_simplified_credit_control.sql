-- Simplified Credit Control V1.1: system category, transaction credit/installment columns, and server-side validation

-- 1. Categories: system category support (CREDIT_PAYMENT)
alter table public.categories
  add column if not exists system_code text,
  add column if not exists is_system boolean not null default false;

alter table public.categories
  add constraint categories_user_system_code_unique unique (user_id, system_code);

alter table public.categories
  add constraint categories_system_flag_consistency_check check (
    (is_system = false and system_code is null)
    or (is_system = true and system_code is not null)
  );

-- Backfill / idempotently ensure special category 'Despesas no Crédito' for every existing user
update public.categories
set
  system_code = 'CREDIT_PAYMENT',
  is_system = true,
  is_active = true,
  type = 'EXPENSE',
  icon_key = 'card',
  color = '#2455D6',
  description = 'Categoria reservada para registrar pagamentos e controlar a liquidação dos gastos no crédito.'
where lower(btrim(name)) = 'despesas no crédito'
  and system_code is null
  and not exists (
    select 1 from public.categories c2
    where c2.user_id = public.categories.user_id
      and c2.system_code = 'CREDIT_PAYMENT'
  );

insert into public.categories (
  user_id, name, type, icon_key, color, description, is_active, is_system, system_code, sort_order
)
select
  u.id,
  'Despesas no Crédito',
  'EXPENSE',
  'card',
  '#2455D6',
  'Categoria reservada para registrar pagamentos e controlar a liquidação dos gastos no crédito.',
  true,
  true,
  'CREDIT_PAYMENT',
  13
from auth.users u
where not exists (
  select 1 from public.categories c
  where c.user_id = u.id
    and c.system_code = 'CREDIT_PAYMENT'
)
on conflict do nothing;

-- Update handle_new_user() to also provision 'Despesas no Crédito'
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_photo_url text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(split_part(coalesce(new.email, ''), '@', 1)), ''),
    'Usuário'
  );

  v_photo_url := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, name, email, photo_url)
  values (
    new.id,
    v_name,
    coalesce(new.email, ''),
    v_photo_url
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, type, icon_key, color, description, is_active, is_system, system_code, sort_order)
  values
    (new.id, 'Comida', 'EXPENSE', 'restaurant', '#E55353', '', true, false, null, 1),
    (new.id, 'Transporte', 'EXPENSE', 'bus', '#F08C34', '', true, false, null, 2),
    (new.id, 'Moradia', 'EXPENSE', 'home', '#8B5CF6', '', true, false, null, 3),
    (new.id, 'Roupas', 'EXPENSE', 'clothes', '#0EA5E9', '', true, false, null, 4),
    (new.id, 'Lazer', 'EXPENSE', 'ticket', '#EC4899', '', true, false, null, 5),
    (new.id, 'Saúde', 'EXPENSE', 'health', '#14B8A6', '', true, false, null, 6),
    (new.id, 'Educação', 'EXPENSE', 'school', '#6366F1', '', true, false, null, 7),
    (new.id, 'Compras', 'EXPENSE', 'bag', '#D97706', '', true, false, null, 8),
    (new.id, 'Internet', 'EXPENSE', 'bolt', '#2855C7', '', true, false, null, 9),
    (new.id, 'Salário', 'INCOME', 'wallet', '#16A34A', '', true, false, null, 10),
    (new.id, 'Freelance', 'INCOME', 'work', '#22C55E', '', true, false, null, 11),
    (new.id, 'Outros', 'BOTH', 'category', '#64748B', '', true, false, null, 12),
    (new.id, 'Despesas no Crédito', 'EXPENSE', 'card', '#2455D6', 'Categoria reservada para registrar pagamentos e controlar a liquidação dos gastos no crédito.', true, true, 'CREDIT_PAYMENT', 13)
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

-- Protect system categories from deletion, deactivation, or type/code mutation (while allowing auth.users cascade delete)
create or replace function private.protect_system_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_system and exists (select 1 from auth.users u where u.id = old.user_id) then
      raise exception 'A categoria especial "%" não pode ser excluída.', old.name
        using errcode = '23514';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.is_system then
    if not new.is_active then
      raise exception 'A categoria especial "%" não pode ser desativada.', old.name
        using errcode = '23514';
    end if;
    if new.type is distinct from old.type then
      raise exception 'Não é permitido alterar o tipo da categoria especial "%".', old.name
        using errcode = '23514';
    end if;
    if new.system_code is distinct from old.system_code or new.is_system is distinct from old.is_system then
      raise exception 'Não é permitido alterar propriedades internas da categoria especial.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.protect_system_category() from public, anon, authenticated;

drop trigger if exists categories_protect_system on public.categories;
create trigger categories_protect_system
before update or delete on public.categories
for each row
execute function private.protect_system_category();

-- 2. Transactions: credit, paid_on, and installment group fields
alter table public.transactions
  add column if not exists is_credit boolean not null default false,
  add column if not exists paid_on date,
  add column if not exists recurrence_group_id uuid,
  add column if not exists installment_number integer,
  add column if not exists total_installments integer;

update public.transactions
set paid_on = occurred_on
where not is_pending
  and not is_credit
  and paid_on is null;

alter table public.transactions
  add constraint transactions_credit_expense_only_check check (
    not (is_credit and type <> 'EXPENSE')
  ),
  add constraint transactions_credit_always_realized_check check (
    not (is_credit and is_pending)
  ),
  add constraint transactions_credit_no_paid_on_check check (
    not (is_credit and paid_on is not null)
  ),
  add constraint transactions_installment_bounds_check check (
    (installment_number is null and total_installments is null)
    or (installment_number >= 1 and total_installments >= installment_number)
  );

create index if not exists transactions_user_credit_idx
  on public.transactions (user_id, occurred_on)
  where is_credit = true;

create index if not exists transactions_recurrence_group_idx
  on public.transactions (user_id, recurrence_group_id)
  where recurrence_group_id is not null;

-- 3. Server-side validation of credit & CREDIT_PAYMENT rules on INSERT/UPDATE
create or replace function private.validate_credit_transaction_rules()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sys_code text;
begin
  select c.system_code
  into v_sys_code
  from public.categories c
  where c.id = new.category_id
    and c.user_id = new.user_id;

  if v_sys_code = 'CREDIT_PAYMENT' then
    if new.type <> 'EXPENSE' then
      raise exception 'A categoria Despesas no Crédito aceita apenas despesas.'
        using errcode = '23514';
    end if;
    if new.is_credit then
      raise exception 'Não é permitido marcar pagamento do crédito como crédito.'
        using errcode = '23514';
    end if;
    if new.is_pending then
      raise exception 'Pagamentos em Despesas no Crédito são sempre confirmados e não podem ficar pendentes.'
        using errcode = '23514';
    end if;
    if new.is_recurring then
      raise exception 'Repetição mensal não é permitida para pagamentos em Despesas no Crédito.'
        using errcode = '23514';
    end if;
    new.paid_on := coalesce(new.paid_on, new.occurred_on);
    return new;
  end if;

  if new.is_credit then
    if new.type <> 'EXPENSE' then
      raise exception 'Não é permitido marcar receita como crédito.'
        using errcode = '23514';
    end if;
    new.is_pending := false;
    new.paid_on := null;
    return new;
  end if;

  if new.is_pending then
    new.paid_on := null;
  else
    new.paid_on := coalesce(new.paid_on, new.occurred_on);
  end if;

  return new;
end;
$$;

revoke all on function private.validate_credit_transaction_rules() from public, anon, authenticated;

drop trigger if exists transactions_validate_credit_rules on public.transactions;
create trigger transactions_validate_credit_rules
before insert or update on public.transactions
for each row
execute function private.validate_credit_transaction_rules();

-- 4. Server-side deferred monthly credit debt balance validation (prevents negative debt & concurrent races)
create or replace function private.validate_credit_monthly_balance()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_credit_cat_id bigint;
  v_affects_credit boolean := false;
  v_bad_ym date;
  v_bad_debt bigint;
begin
  v_user_id := coalesce(new.user_id, old.user_id);

  select c.id
  into v_credit_cat_id
  from public.categories c
  where c.user_id = v_user_id
    and c.system_code = 'CREDIT_PAYMENT';

  if v_credit_cat_id is null then
    return null;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    if new.is_credit or new.category_id = v_credit_cat_id then
      v_affects_credit := true;
    end if;
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    if old.is_credit or old.category_id = v_credit_cat_id then
      v_affects_credit := true;
    end if;
  end if;

  if not v_affects_credit then
    return null;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('care_credit:' || v_user_id::text));

  with monthly as (
    select
      pg_catalog.date_trunc('month', t.occurred_on)::date as ym,
      sum(case when t.is_credit then t.amount_cents else 0 end) as credit_cents,
      sum(case when not t.is_credit and not t.is_pending and t.category_id = v_credit_cat_id then t.amount_cents else 0 end) as paid_cents
    from public.transactions t
    where t.user_id = v_user_id
      and (t.is_credit or (t.category_id = v_credit_cat_id and not t.is_pending))
    group by 1
  ),
  running as (
    select
      ym,
      sum(credit_cents - paid_cents) over (order by ym rows between unbounded preceding and current row) as debt_cents
    from monthly
  )
  select ym, debt_cents
  into v_bad_ym, v_bad_debt
  from running
  where debt_cents < 0
  order by ym asc
  limit 1;

  if v_bad_ym is not null then
    if tg_op = 'DELETE' then
      raise exception 'Não é possível excluir: a dívida acumulada no crédito ficaria negativa em %.', pg_catalog.to_char(v_bad_ym, 'MM/YYYY')
        using errcode = '23514';
    else
      raise exception 'Pagamento superior à dívida acumulada no crédito em % (saldo não pode ficar negativo).', pg_catalog.to_char(v_bad_ym, 'MM/YYYY')
        using errcode = '23514';
    end if;
  end if;

  return null;
end;
$$;

revoke all on function private.validate_credit_monthly_balance() from public, anon, authenticated;

drop trigger if exists transactions_validate_credit_balance on public.transactions;
create constraint trigger transactions_validate_credit_balance
after insert or update or delete on public.transactions
deferrable initially deferred
for each row
execute function private.validate_credit_monthly_balance();
