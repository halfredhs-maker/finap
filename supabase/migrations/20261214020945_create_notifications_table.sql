-- Notifications, colored sticky notes, tasks, and payment/limit reminders
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'NOTE' check (
    kind in ('NOTE', 'TASK', 'PAYMENT_OVERDUE', 'PAYMENT_DUE', 'LIMIT_WARNING', 'LIMIT_EXCEEDED')
  ),
  title text not null default '',
  content text not null default '',
  color text not null default 'yellow' check (
    color in ('yellow', 'pink', 'green', 'blue', 'purple', 'red', 'orange')
  ),
  status text not null default 'OPEN' check (
    status in ('OPEN', 'DONE', 'DISMISSED')
  ),
  due_date date,
  is_pinned boolean not null default false,
  source_key text,
  transaction_id bigint references public.transactions(id) on delete cascade,
  category_id bigint references public.categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notifications_text_not_empty_check check (
    length(btrim(title)) > 0 or length(btrim(content)) > 0
  )
);

-- Indexes for user feed, deduplication of auto-alerts, and FK lookups
create index notifications_user_feed_idx
  on public.notifications (user_id, status, is_pinned desc, created_at desc);

create unique index notifications_user_source_key_unique_idx
  on public.notifications (user_id, source_key)
  where source_key is not null;

create index notifications_transaction_id_idx
  on public.notifications (transaction_id)
  where transaction_id is not null;

create index notifications_category_id_idx
  on public.notifications (category_id)
  where category_id is not null;

-- Least privilege grants
revoke all on table public.notifications from anon;
revoke all on sequence public.notifications_id_seq from anon;
revoke truncate, references, trigger on table public.notifications from authenticated;

-- RLS policies
alter table public.notifications enable row level security;

create policy "Users can view own notifications"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own notifications"
  on public.notifications for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      transaction_id is null
      or exists (
        select 1 from public.transactions t
        where t.id = transaction_id and t.user_id = (select auth.uid())
      )
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );

create policy "Users can update own notifications"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      transaction_id is null
      or exists (
        select 1 from public.transactions t
        where t.id = transaction_id and t.user_id = (select auth.uid())
      )
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );

create policy "Users can delete own notifications"
  on public.notifications for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Automatic updated_at trigger
create trigger notifications_set_updated_at
  before update on public.notifications
  for each row
  execute function private.set_updated_at();
