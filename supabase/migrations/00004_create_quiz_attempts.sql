-- 00004_create_quiz_attempts.sql
-- Immutable record of server-graded quiz submissions.
-- Written exclusively by server route handlers using service_role.

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  formula_id text not null,
  answers jsonb not null,
  score int not null check (score >= 0 and score <= 3),
  passed boolean not null,
  created_at timestamptz not null default now()
);

create index quiz_attempts_user_formula_created_idx
  on public.quiz_attempts (user_id, formula_id, created_at desc);

-- Enable Row-Level Security immediately upon table creation.
alter table public.quiz_attempts enable row level security;
