-- Admin-only readable feedback table
-- Clients (anon or authenticated) can submit feedback, but only service_role / admin can read it.

create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  email text check (email is null or char_length(email) <= 254),
  category text not null default 'other' check (category in ('bug', 'content', 'feature', 'other')),
  message text not null check (char_length(trim(message)) between 5 and 2000),
  page_path text check (page_path is null or char_length(page_path) <= 200),
  created_at timestamptz not null default now()
);

create index feedback_created_at_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;

-- Allow anonymous or signed-in learners to insert feedback while preventing user_id spoofing.
create policy "feedback_insert_own_or_anon"
  on public.feedback
  for insert
  to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

-- Defense-in-depth: revoke SELECT/UPDATE/DELETE from client roles so only service_role (admin) can read feedback.
revoke select, update, delete on public.feedback from anon, authenticated;
