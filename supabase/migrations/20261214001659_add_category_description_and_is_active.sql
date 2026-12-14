-- Add description and is_active status to public.categories for WebPC category management
alter table public.categories
  add column if not exists description text not null default '',
  add column if not exists is_active boolean not null default true;
