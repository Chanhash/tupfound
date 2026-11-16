-- Automatically create a profiles row whenever a new auth user is created.
-- Run once in the Supabase SQL editor (after 001_profile_names.sql).

-- 1. Defaults, so a bare insert of just (id) is always valid.
alter table public.profiles
  alter column role set default 'user',
  alter column created_at set default now();

-- 2. The function the trigger calls.
--    security definer: runs as the function owner, since the auth service
--    that inserts into auth.users can't write to public.profiles itself.
--    search_path = '': forces fully-qualified names (Supabase's recommended hardening).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, username)
  values (
    new.id,
    new.email,
    -- Filled from signUp({ options: { data: { display_name, username } } }).
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(lower(trim(new.raw_user_meta_data ->> 'username')), '')
  )
  on conflict (id) do nothing;
  return new;
exception
  -- Bad/taken username in metadata: still create the profile (without the
  -- username) rather than making the whole signup fail.
  when unique_violation or check_violation then
    insert into public.profiles (id, email)
    values (new.id, new.email)
    on conflict (id) do nothing;
    return new;
end;
$$;

-- 3. The trigger itself.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Backfill: give every existing account without a profile one now.
insert into public.profiles (id, email)
select u.id, u.email
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;
