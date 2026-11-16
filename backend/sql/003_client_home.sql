-- Client home: report details + retrieval requests ("This is mine!").
-- Run once in the Supabase SQL editor (after 002_auto_create_profile.sql).

-- 1. Extra report fields from the "I lost / I found something" form.
alter table public.items
  add column if not exists occurred_on date,   -- when it was lost / found
  add column if not exists held_at text;       -- found items only: where it is now

alter table public.items
  drop constraint if exists items_held_at_check,
  add constraint items_held_at_check
    check (held_at is null or held_at in ('desk', 'reporter'));

-- 2. A user's claim on a found item.
create table if not exists public.retrieval_requests (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'verifying', 'ready', 'retrieved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One request per user per item.
  unique (item_id, user_id)
);

create index if not exists retrieval_requests_user_idx on public.retrieval_requests (user_id);
create index if not exists items_reported_by_idx on public.items (reported_by);

-- Only the backend (service key) touches this table; RLS with no policies
-- blocks direct access with the anon/publishable key.
alter table public.retrieval_requests enable row level security;
