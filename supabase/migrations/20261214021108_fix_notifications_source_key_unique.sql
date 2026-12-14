-- Replace partial unique index with a standard UNIQUE constraint (Postgres treats NULLs as distinct,
-- so unlimited manual notes with source_key IS NULL are allowed while PostgREST ON CONFLICT works cleanly)
drop index if exists public.notifications_user_source_key_unique_idx;

alter table public.notifications
  add constraint notifications_user_source_key_unique unique (user_id, source_key);
