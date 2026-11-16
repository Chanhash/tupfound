-- Adds display name + username to profiles.
-- Run once in the Supabase SQL editor.

alter table public.profiles
  add column if not exists display_name text,
  add column if not exists username text;

-- Existing rows keep NULLs; new signups always set both (enforced by the API).
alter table public.profiles
  drop constraint if exists profiles_display_name_length,
  add constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) between 1 and 50);

alter table public.profiles
  drop constraint if exists profiles_username_format,
  add constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,20}$');

-- Usernames are unique (stored lowercase, so this is case-insensitive).
create unique index if not exists profiles_username_key on public.profiles (username);
