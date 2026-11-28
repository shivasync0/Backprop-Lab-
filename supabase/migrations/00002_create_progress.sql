-- 00002_create_progress.sql
-- Tracks per-user learning status and SM-2 review schedule per formula.
-- Only trusted server code (service_role) may write rows to this table.

create type public.progress_status as enum (
  'unseen',
  'read',
  'practiced',
  'mastered'
);

create table public.progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  formula_id text not null,
  status public.progress_status not null default 'unseen',
  quiz_best int not null default 0 check (quiz_best >= 0 and quiz_best <= 3),
  first_read_at timestamptz,
  practiced_at timestamptz,
  mastered_at timestamptz,
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  primary key (user_id, formula_id)
);

-- Index to efficiently fetch due spaced-repetition reviews for a user.
create index progress_user_next_review_idx
  on public.progress (user_id, next_review_at);

-- Enable Row-Level Security immediately upon table creation.
alter table public.progress enable row level security;
