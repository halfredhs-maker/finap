-- 1. Least-privilege grants: revoke anon access and unnecessary table privileges from authenticated
revoke all on table
  public.profiles,
  public.categories,
  public.transactions,
  public.expense_limits
from anon;

revoke all on sequence
  public.categories_id_seq,
  public.transactions_id_seq,
  public.expense_limits_id_seq
from anon;

revoke truncate, references, trigger on table
  public.profiles,
  public.categories,
  public.transactions,
  public.expense_limits
from authenticated;

-- 2. Improve handle_new_user() for OAuth metadata fallbacks and add email sync trigger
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
    (new.id, 'Outros', 'BOTH', 'category', '#64748B', 12)
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create or replace function private.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = coalesce(new.email, '')
  where id = new.id
    and email is distinct from coalesce(new.email, '');

  return new;
end;
$$;

revoke all on function private.handle_user_email_updated() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
after update of email on auth.users
for each row
when (old.email is distinct from new.email)
execute function private.handle_user_email_updated();

-- 3. Domain integrity constraints & triggers
alter table public.profiles
  add constraint profiles_name_not_blank_check
  check (length(btrim(name)) > 0);

alter table public.categories
  add constraint categories_name_not_blank_check
  check (length(btrim(name)) > 0);

create unique index categories_user_id_lower_name_unique_idx
  on public.categories (user_id, lower(btrim(name)));

create or replace function private.validate_transaction_category()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cat_type text;
begin
  select c.type
  into v_cat_type
  from public.categories c
  where c.id = new.category_id
    and c.user_id = new.user_id;

  if v_cat_type is null then
    raise exception 'Categoria inválida ou não pertence ao usuário.'
      using errcode = '23514';
  end if;

  if v_cat_type <> 'BOTH' and v_cat_type <> new.type then
    raise exception 'Tipo da transação (%) incompatível com a categoria (%).', new.type, v_cat_type
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.validate_transaction_category() from public, anon, authenticated;

drop trigger if exists transactions_validate_category on public.transactions;
create trigger transactions_validate_category
before insert or update of category_id, type, user_id on public.transactions
for each row
execute function private.validate_transaction_category();

create or replace function private.validate_expense_limit_category()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cat_type text;
begin
  select c.type
  into v_cat_type
  from public.categories c
  where c.id = new.category_id
    and c.user_id = new.user_id;

  if v_cat_type is null then
    raise exception 'Categoria inválida ou não pertence ao usuário.'
      using errcode = '23514';
  end if;

  if v_cat_type not in ('EXPENSE', 'BOTH') then
    raise exception 'Limites de gasto só podem ser definidos para categorias de despesa.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.validate_expense_limit_category() from public, anon, authenticated;

drop trigger if exists expense_limits_validate_category on public.expense_limits;
create trigger expense_limits_validate_category
before insert or update of category_id, user_id on public.expense_limits
for each row
execute function private.validate_expense_limit_category();

create or replace function private.validate_category_type_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.type <> 'BOTH' and exists (
    select 1
    from public.transactions t
    where t.category_id = new.id
      and t.type <> new.type
  ) then
    raise exception 'Não é possível alterar o tipo da categoria pois existem lançamentos incompatíveis.'
      using errcode = '23514';
  end if;

  if new.type = 'INCOME' and exists (
    select 1
    from public.expense_limits l
    where l.category_id = new.id
  ) then
    raise exception 'Não é possível alterar a categoria para receita enquanto houver um limite de gasto vinculado.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.validate_category_type_change() from public, anon, authenticated;

drop trigger if exists categories_validate_type_change on public.categories;
create trigger categories_validate_type_change
before update of type on public.categories
for each row
when (old.type is distinct from new.type)
execute function private.validate_category_type_change();

-- 4. Private Storage bucket for profile avatars + owner-only RLS policies (supports upsert)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can view own avatar"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can upload own avatar"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can update own avatar"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can delete own avatar"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
