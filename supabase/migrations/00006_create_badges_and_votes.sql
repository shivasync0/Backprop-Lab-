-- 00006_create_badges_and_votes.sql
-- Creates badges catalog, user_badges awards, and formula_votes topic requests.

create table public.badges (
  id text primary key,
  name text not null,
  description text not null
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.badges enable row level security;

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id text not null references public.badges (id) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.user_badges enable row level security;

create table public.formula_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  topic text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, topic)
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.formula_votes enable row level security;
