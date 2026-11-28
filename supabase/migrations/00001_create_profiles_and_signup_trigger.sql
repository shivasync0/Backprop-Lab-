-- 00001_create_profiles_and_signup_trigger.sql
-- Creates the public.profiles table linked 1:1 with auth.users, enables RLS,
-- and installs a trigger that provisions a profile row automatically on signup.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  public_slug text unique,
  is_public boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.profiles enable row level security;

-- Trigger function: creates a profile row whenever a new user registers in auth.users.
-- Runs as SECURITY DEFINER with a locked search_path so it bypasses RLS safely on signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  slug_base text;
  generated_slug text;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'engineer'), '@', 1)
  );

  slug_base := regexp_replace(lower(raw_name), '[^a-z0-9]+', '-', 'g');
  slug_base := trim(both '-' from slug_base);
  if slug_base = '' then
    slug_base := 'engineer';
  end if;

  generated_slug := left(slug_base, 24) || '-' || left(replace(new.id::text, '-', ''), 8);

  insert into public.profiles (id, display_name, public_slug)
  values (new.id, raw_name, generated_slug)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
