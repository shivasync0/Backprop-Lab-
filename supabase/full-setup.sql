-- Backprop Lab — Full Database Setup SQL (Migrations 00001..00013 + catalog seed)
-- Paste into Supabase Dashboard -> SQL Editor -> Run

-- ──────────────────────────────────────────────────────────────
-- FILE: 00001_create_profiles_and_signup_trigger.sql
-- ──────────────────────────────────────────────────────────────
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

-- ──────────────────────────────────────────────────────────────
-- FILE: 00002_create_progress.sql
-- ──────────────────────────────────────────────────────────────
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

-- ──────────────────────────────────────────────────────────────
-- FILE: 00003_create_events.sql
-- ──────────────────────────────────────────────────────────────
-- 00003_create_events.sql
-- Append-only learning & telemetry event log with idempotency per (user_id, client_event_id).

create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  formula_id text,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  client_event_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  constraint events_user_client_event_unique unique (user_id, client_event_id)
);

-- Index for per-user timeline and daily-active/streak queries.
create index events_user_id_created_at_idx
  on public.events (user_id, created_at);

-- Index for formula-level analytics aggregation by event type.
create index events_formula_id_type_idx
  on public.events (formula_id, type);

-- Enable Row-Level Security immediately upon table creation.
alter table public.events enable row level security;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00004_create_quiz_attempts.sql
-- ──────────────────────────────────────────────────────────────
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

-- ──────────────────────────────────────────────────────────────
-- FILE: 00005_create_streaks.sql
-- ──────────────────────────────────────────────────────────────
-- 00005_create_streaks.sql
-- Tracks daily study streaks and streak-freeze balance per user.
-- Written exclusively by server code using service_role.

create table public.streaks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current int not null default 0 check (current >= 0),
  longest int not null default 0 check (longest >= 0),
  last_active_date date,
  freezes_available int not null default 1 check (freezes_available >= 0),
  freeze_refilled_on date
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.streaks enable row level security;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00006_create_badges_and_votes.sql
-- ──────────────────────────────────────────────────────────────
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

-- ──────────────────────────────────────────────────────────────
-- FILE: 00007_rls_policies.sql
-- ──────────────────────────────────────────────────────────────
-- 00007_rls_policies.sql
-- Defines least-privilege Row-Level Security policies for every table.
-- Remember: any operation without a matching permissive policy is denied by default
-- for anon/authenticated roles, while the server-only service_role bypasses RLS.

-- ============================================================================
-- 1. profiles
-- ============================================================================

-- Policy: Allow signed-in users to read their own profile row even when is_public = false,
-- so they can view private account settings, timezone, and share toggle state.
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

-- Policy: Allow anyone (authenticated or anonymous) to read a profile row ONLY when the user
-- has explicitly opted into public sharing via is_public = true (used for /card/[slug]).
create policy "profiles_select_public"
  on public.profiles
  for select
  using (is_public = true);

-- Policy: Allow signed-in users to update their own profile preferences (display_name,
-- public_slug, is_public, timezone). WITH CHECK prevents reassigning id to another user.
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Note: No client INSERT or DELETE policy on profiles; signup rows are created by the
-- on_auth_user_created trigger and deletions cascade from auth.users via server admin.

-- ============================================================================
-- 2. progress
-- ============================================================================

-- Policy: Allow signed-in users to read only their own per-formula learning state,
-- best quiz scores, and spaced-repetition timestamps.
create policy "progress_select_own"
  on public.progress
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on progress.
-- Mastery status ('read', 'practiced', 'mastered') and SM-2 dates must never be
-- trusted from the client and are written exclusively by server code with service_role.

-- ============================================================================
-- 3. events
-- ============================================================================

-- Policy: Allow signed-in users to read only their own historical events.
create policy "events_select_own"
  on public.events
  for select
  using (auth.uid() = user_id);

-- Policy: Allow signed-in users to insert ONLY their own events (auth.uid() = user_id),
-- preventing spoofing of another user's telemetry; (user_id, client_event_id) guarantees idempotency.
create policy "events_insert_own"
  on public.events
  for insert
  with check (auth.uid() = user_id);

-- Note: Intentionally NO UPDATE or DELETE policies on events; event history is append-only.

-- ============================================================================
-- 4. quiz_attempts
-- ============================================================================

-- Policy: Allow signed-in users to read only their own past quiz attempts and server-graded scores.
create policy "quiz_attempts_select_own"
  on public.quiz_attempts
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on quiz_attempts.
-- Attempts are graded and written exclusively by server code using service_role so
-- clients cannot forge passing scores or mutate immutable attempt logs.

-- ============================================================================
-- 5. streaks
-- ============================================================================

-- Policy: Allow signed-in users to read only their own streak counters and freeze balance.
create policy "streaks_select_own"
  on public.streaks
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on streaks.
-- Daily streak increments, resets, and freeze refills are written solely by server code
-- with service_role to prevent client-side streak manipulation.

-- ============================================================================
-- 6. badges
-- ============================================================================

-- Policy: Allow anyone to read the badge catalog (id, name, description) so badge
-- labels can be rendered anywhere in the UI; badge definitions are non-sensitive metadata.
create policy "badges_select_all"
  on public.badges
  for select
  using (true);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on badges; catalog entries
-- are managed solely via migrations or service_role.

-- ============================================================================
-- 7. user_badges
-- ============================================================================

-- Policy: Allow signed-in users to read only the badges they have been awarded.
create policy "user_badges_select_own"
  on public.user_badges
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on user_badges.
-- Badges are awarded exclusively by trusted server code using service_role.

-- ============================================================================
-- 8. formula_votes
-- ============================================================================

-- Policy: Allow signed-in users to read only their own submitted formula topic votes.
create policy "formula_votes_select_own"
  on public.formula_votes
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO client INSERT, UPDATE, or DELETE policies on formula_votes;
-- clients may insert directly only into events, while topic votes are validated and
-- persisted server-side via service_role.

-- ──────────────────────────────────────────────────────────────
-- FILE: 00008_add_review_scheduling_columns.sql
-- ──────────────────────────────────────────────────────────────
-- 00008_add_review_scheduling_columns.sql
-- Adds fixed-interval spaced repetition columns ([1, 3, 7, 21] days) and
-- decayed state tracking to public.progress.

alter table public.progress
  add column if not exists review_interval_days int not null default 1
    check (review_interval_days in (1, 3, 7, 21)),
  add column if not exists is_decayed boolean not null default false,
  add column if not exists review_count int not null default 0
    check (review_count >= 0);

-- ──────────────────────────────────────────────────────────────
-- FILE: 00009_seed_badges.sql
-- ──────────────────────────────────────────────────────────────
-- 00009_seed_badges.sql
-- Seeds all achievement badges (core milestones + per-section completion) idempotently.

insert into public.badges (id, name, description) values
  ('first-read', 'READ ONE', 'Finished one formula page. Reading is not mastery. Run the code or pass the check next.'),
  ('first-run', 'CODE RAN', 'Executed your first NumPy block in the browser. Next step: pass the 3-question check.'),
  ('first-mastery', 'FIRST BLOOD', 'Passed your first server-graded check. One formula proven. Open the next unlocked formula.'),
  ('ten-mastered', 'TEN PROVEN', 'Mastered 10 formulas with verified checks. Keep clearing overdue reviews so none decay.'),
  ('seven-day-streak', 'SEVEN IN A ROW', 'Studied on 7 consecutive local days. Read, run code, or pass a check tomorrow to hold it.'),
  ('thirty-day-streak', 'NO DAYS OFF', 'Held an unbroken 30-day study streak. Keep passing checks and clearing daily reviews.'),
  ('section-complete-tensors-and-norms', '01 PROVEN', 'Mastered every authored formula in Tensors & Norms. Move to the next unlocked section.'),
  ('section-complete-probability-and-entropy', '02 PROVEN', 'Mastered every authored formula in Probability & Entropy. Move to the next unlocked section.'),
  ('section-complete-information-divergence', '03 PROVEN', 'Mastered every authored formula in Information Divergence. Move to the next unlocked section.'),
  ('section-complete-activations-and-gating', '04 PROVEN', 'Mastered every authored formula in Activations & Gating. Move to the next unlocked section.'),
  ('section-complete-normalization', '05 PROVEN', 'Mastered every authored formula in Normalization Layers. Move to the next unlocked section.'),
  ('section-complete-attention-mechanisms', '06 PROVEN', 'Mastered every authored formula in Attention Mechanisms. Move to the next unlocked section.'),
  ('section-complete-positional-encodings', '07 PROVEN', 'Mastered every authored formula in Positional Encodings. Move to the next unlocked section.'),
  ('section-complete-transformer-blocks', '08 PROVEN', 'Mastered every authored formula in Transformer Blocks. Move to the next unlocked section.'),
  ('section-complete-decoding-and-sampling', '09 PROVEN', 'Mastered every authored formula in Decoding & Sampling. Move to the next unlocked section.'),
  ('section-complete-optimization-and-schedules', '10 PROVEN', 'Mastered every authored formula in Optimization & Schedules. Move to the next unlocked section.'),
  ('section-complete-regularization-and-init', '11 PROVEN', 'Mastered every authored formula in Regularization & Init. Move to the next unlocked section.'),
  ('section-complete-backpropagation-and-autodiff', '12 PROVEN', 'Mastered every authored formula in Backpropagation & Autodiff. Move to the next unlocked section.'),
  ('section-complete-scaling-laws-and-compute', '13 PROVEN', 'Mastered every authored formula in Scaling Laws & Compute. Move to the next unlocked section.'),
  ('section-complete-lora-and-quantization', '14 PROVEN', 'Mastered every authored formula in LoRA & Quantization. Move to the next unlocked section.'),
  ('section-complete-mdp-and-bellman', '15 PROVEN', 'Mastered every authored formula in MDPs & Bellman Equations. Move to the next unlocked section.'),
  ('section-complete-temporal-difference-and-q', '16 PROVEN', 'Mastered every authored formula in TD Learning & Q-Learning. Move to the next unlocked section.'),
  ('section-complete-policy-gradients', '17 PROVEN', 'Mastered every authored formula in Policy Gradients. Move to the next unlocked section.'),
  ('section-complete-actor-critic-and-gae', '18 PROVEN', 'Mastered every authored formula in Actor-Critic & GAE. Move to the next unlocked section.'),
  ('section-complete-trust-region-and-ppo', '19 PROVEN', 'Mastered every authored formula in Trust Region & PPO. Move to the next unlocked section.'),
  ('section-complete-rlhf-and-preference-opt', '20 PROVEN', 'Mastered every authored formula in RLHF & Preference Optimization. Move to the next unlocked section.')
on conflict (id) do update
  set name = excluded.name,
      description = excluded.description;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00010_admin_analytics.sql
-- ──────────────────────────────────────────────────────────────
-- 00010_admin_analytics.sql
-- Adds curriculum catalog mapping, analytics indexes, least-privilege views,
-- and date-range parameterized RPC functions for the server-gated /admin dashboard.

-- ============================================================================
-- 1. Formula Catalog (maps formula_id -> curriculum section for SQL analytics)
-- ============================================================================

create table public.formula_catalog (
  formula_id text primary key,
  title text not null,
  section_id text not null,
  section_number int not null check (section_number >= 1 and section_number <= 20),
  section_title text not null,
  updated_at timestamptz not null default now()
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.formula_catalog enable row level security;

-- Policy: Allow anyone to read non-sensitive formula-to-section catalog metadata;
-- writes are restricted to migrations and service_role only.
create policy "formula_catalog_select_all"
  on public.formula_catalog
  for select
  using (true);

insert into public.formula_catalog (formula_id, title, section_id, section_number, section_title)
values
  ('cross-entropy', 'Cross-Entropy Loss', 'probability-and-entropy', 2, 'Probability & Entropy'),
  (
    'scaled-dot-product-attention',
    'Scaled Dot-Product Attention',
    'attention-mechanisms',
    6,
    'Attention Mechanisms'
  )
on conflict (formula_id) do update
  set title = excluded.title,
      section_id = excluded.section_id,
      section_number = excluded.section_number,
      section_title = excluded.section_title,
      updated_at = now();

-- Supporting indexes for time-range analytics scans.
create index if not exists profiles_created_at_idx
  on public.profiles (created_at);

create index if not exists events_created_at_idx
  on public.events (created_at);

create index if not exists quiz_attempts_formula_created_idx
  on public.quiz_attempts (formula_id, created_at);

create index if not exists progress_mastered_at_idx
  on public.progress (mastered_at)
  where mastered_at is not null;

-- ============================================================================
-- 2. Parameterized Analytics RPC Functions (service_role only)
-- ============================================================================

-- 2a. Daily & rolling 7-day Weekly Active Users across [p_from .. p_to].
create or replace function public.admin_get_active_users(
  p_from date,
  p_to date
)
returns table (
  activity_date date,
  dau bigint,
  wau bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with days as (
    select generate_series(p_from, p_to, interval '1 day')::date as activity_date
  ),
  active_events as (
    select distinct
      e.user_id,
      (e.created_at at time zone 'UTC')::date as event_date
    from public.events e
    where (e.created_at at time zone 'UTC')::date between (p_from - 6) and p_to
    union
    select distinct
      qa.user_id,
      (qa.created_at at time zone 'UTC')::date as event_date
    from public.quiz_attempts qa
    where (qa.created_at at time zone 'UTC')::date between (p_from - 6) and p_to
  )
  select
    d.activity_date,
    coalesce(count(distinct ae.user_id) filter (where ae.event_date = d.activity_date), 0)::bigint as dau,
    coalesce(
      count(distinct ae.user_id) filter (
        where ae.event_date between (d.activity_date - 6) and d.activity_date
      ),
      0
    )::bigint as wau
  from days d
  left join active_events ae
    on ae.event_date between (d.activity_date - 6) and d.activity_date
  group by d.activity_date
  order by d.activity_date asc;
$$;

-- 2b. New users signed up per UTC day across [p_from .. p_to].
create or replace function public.admin_get_new_users_per_day(
  p_from date,
  p_to date
)
returns table (
  signup_date date,
  new_users bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with days as (
    select generate_series(p_from, p_to, interval '1 day')::date as signup_date
  )
  select
    d.signup_date,
    coalesce(count(p.id), 0)::bigint as new_users
  from days d
  left join public.profiles p
    on (p.created_at at time zone 'UTC')::date = d.signup_date
  group by d.signup_date
  order by d.signup_date asc;
$$;

-- 2c. Signup-to-first-mastery conversion within 7 days of profile creation.
create or replace function public.admin_get_signup_mastery_conversion(
  p_from date,
  p_to date
)
returns table (
  signup_date date,
  signups bigint,
  converted_within_7d bigint,
  conversion_rate numeric,
  avg_hours_to_mastery numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with first_mastery as (
    select
      pr.user_id,
      min(pr.mastered_at) as first_mastered_at
    from public.progress pr
    where pr.mastered_at is not null
    group by pr.user_id
  ),
  user_conversion as (
    select
      (p.created_at at time zone 'UTC')::date as signup_date,
      p.id as user_id,
      (
        fm.first_mastered_at is not null
        and fm.first_mastered_at >= p.created_at
        and fm.first_mastered_at <= p.created_at + interval '7 days'
      ) as converted_7d,
      case
        when fm.first_mastered_at is not null
          and fm.first_mastered_at >= p.created_at
          and fm.first_mastered_at <= p.created_at + interval '7 days'
        then extract(epoch from (fm.first_mastered_at - p.created_at)) / 3600.0
        else null
      end as hours_to_mastery
    from public.profiles p
    left join first_mastery fm on fm.user_id = p.id
    where (p.created_at at time zone 'UTC')::date between p_from and p_to
  ),
  days as (
    select generate_series(p_from, p_to, interval '1 day')::date as signup_date
  )
  select
    d.signup_date,
    coalesce(count(uc.user_id), 0)::bigint as signups,
    coalesce(count(uc.user_id) filter (where uc.converted_7d), 0)::bigint as converted_within_7d,
    case
      when count(uc.user_id) = 0 then null
      else round(
        (count(uc.user_id) filter (where uc.converted_7d))::numeric / count(uc.user_id)::numeric,
        4
      )
    end as conversion_rate,
    round(avg(uc.hours_to_mastery)::numeric, 2) as avg_hours_to_mastery
  from days d
  left join user_conversion uc on uc.signup_date = d.signup_date
  group by d.signup_date
  order by d.signup_date asc;
$$;

-- 2d. Per-formula read rate, quiz attempt rate, pass rate, and NEEDS A BETTER EXPLANATION flag
--     (pass rate strictly below 40% AND at least 20 quiz attempts).
create or replace function public.admin_get_formula_stats(
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  formula_id text,
  exposed_users bigint,
  read_users bigint,
  quiz_attempt_users bigint,
  quiz_attempts bigint,
  quiz_passes bigint,
  read_rate numeric,
  quiz_attempt_rate numeric,
  pass_rate numeric,
  needs_better_explanation boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  with exposed as (
    select distinct e.formula_id, e.user_id
    from public.events e
    where e.formula_id is not null
      and e.created_at between p_from and p_to
    union
    select distinct pr.formula_id, pr.user_id
    from public.progress pr
    where pr.status <> 'unseen'
      and coalesce(pr.first_read_at, pr.practiced_at, pr.mastered_at) between p_from and p_to
    union
    select distinct qa.formula_id, qa.user_id
    from public.quiz_attempts qa
    where qa.created_at between p_from and p_to
  ),
  reads as (
    select distinct e.formula_id, e.user_id
    from public.events e
    where e.formula_id is not null
      and e.type = 'read_complete'
      and e.created_at between p_from and p_to
    union
    select distinct pr.formula_id, pr.user_id
    from public.progress pr
    where pr.status in ('read', 'practiced', 'mastered')
      and coalesce(pr.first_read_at, pr.practiced_at, pr.mastered_at) between p_from and p_to
  ),
  attempts_agg as (
    select
      qa.formula_id,
      count(distinct qa.user_id)::bigint as quiz_attempt_users,
      count(*)::bigint as quiz_attempts,
      count(*) filter (where qa.passed)::bigint as quiz_passes
    from public.quiz_attempts qa
    where qa.created_at between p_from and p_to
    group by qa.formula_id
  ),
  all_formulas as (
    select formula_id from public.formula_catalog
    union
    select formula_id from exposed
    union
    select formula_id from attempts_agg
  ),
  exposed_counts as (
    select formula_id, count(distinct user_id)::bigint as exposed_users
    from exposed
    group by formula_id
  ),
  read_counts as (
    select formula_id, count(distinct user_id)::bigint as read_users
    from reads
    group by formula_id
  )
  select
    af.formula_id,
    coalesce(ec.exposed_users, 0)::bigint as exposed_users,
    coalesce(rc.read_users, 0)::bigint as read_users,
    coalesce(aa.quiz_attempt_users, 0)::bigint as quiz_attempt_users,
    coalesce(aa.quiz_attempts, 0)::bigint as quiz_attempts,
    coalesce(aa.quiz_passes, 0)::bigint as quiz_passes,
    case
      when coalesce(ec.exposed_users, 0) = 0 then null
      else round(coalesce(rc.read_users, 0)::numeric / ec.exposed_users::numeric, 4)
    end as read_rate,
    case
      when coalesce(ec.exposed_users, 0) = 0 then null
      else round(coalesce(aa.quiz_attempt_users, 0)::numeric / ec.exposed_users::numeric, 4)
    end as quiz_attempt_rate,
    case
      when coalesce(aa.quiz_attempts, 0) = 0 then null
      else round(coalesce(aa.quiz_passes, 0)::numeric / aa.quiz_attempts::numeric, 4)
    end as pass_rate,
    (
      coalesce(aa.quiz_attempts, 0) >= 20
      and (coalesce(aa.quiz_passes, 0)::numeric / nullif(aa.quiz_attempts, 0)::numeric) < 0.4
    ) as needs_better_explanation
  from all_formulas af
  left join exposed_counts ec on ec.formula_id = af.formula_id
  left join read_counts rc on rc.formula_id = af.formula_id
  left join attempts_agg aa on aa.formula_id = af.formula_id
  order by af.formula_id asc;
$$;

-- 2e. Drop-off by section: users who read >= 1 formula in the section vs users who mastered >= 5.
create or replace function public.admin_get_section_dropoff(
  p_from timestamptz,
  p_to timestamptz,
  p_formula_map jsonb default null
)
returns table (
  section_id text,
  users_read_one_plus bigint,
  users_mastered_five_plus bigint,
  dropoff_count bigint,
  dropoff_rate numeric,
  five_mastery_rate numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with formula_sections as (
    select
      m.formula_id,
      m.section_id
    from jsonb_to_recordset(coalesce(p_formula_map, '[]'::jsonb)) as m(
      formula_id text,
      section_id text
    )
    union
    select
      fc.formula_id,
      fc.section_id
    from public.formula_catalog fc
    where p_formula_map is null or jsonb_array_length(p_formula_map) = 0
  ),
  user_formula_read as (
    select distinct
      fs.section_id,
      r.user_id,
      r.formula_id
    from (
      select e.user_id, e.formula_id
      from public.events e
      where e.type = 'read_complete'
        and e.formula_id is not null
        and e.created_at between p_from and p_to
      union
      select pr.user_id, pr.formula_id
      from public.progress pr
      where pr.status in ('read', 'practiced', 'mastered')
        and coalesce(pr.first_read_at, pr.practiced_at, pr.mastered_at) between p_from and p_to
    ) r
    join formula_sections fs on fs.formula_id = r.formula_id
  ),
  user_formula_mastered as (
    select distinct
      fs.section_id,
      pr.user_id,
      pr.formula_id
    from public.progress pr
    join formula_sections fs on fs.formula_id = pr.formula_id
    where pr.status = 'mastered'
      and pr.mastered_at is not null
      and pr.mastered_at between p_from and p_to
  ),
  per_user_section as (
    select
      coalesce(ur.section_id, um.section_id) as section_id,
      coalesce(ur.user_id, um.user_id) as user_id,
      count(distinct ur.formula_id) as read_count,
      count(distinct um.formula_id) as mastered_count
    from user_formula_read ur
    full outer join user_formula_mastered um
      on um.section_id = ur.section_id
     and um.user_id = ur.user_id
    group by coalesce(ur.section_id, um.section_id), coalesce(ur.user_id, um.user_id)
  )
  select
    pus.section_id,
    count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1)::bigint as users_read_one_plus,
    count(distinct pus.user_id) filter (where pus.mastered_count >= 5)::bigint as users_mastered_five_plus,
    greatest(
      0,
      count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1)
      - count(distinct pus.user_id) filter (where pus.mastered_count >= 5)
    )::bigint as dropoff_count,
    case
      when count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1) = 0 then null
      else round(
        (
          count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1)
          - count(distinct pus.user_id) filter (where pus.mastered_count >= 5)
        )::numeric
        / (count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1))::numeric,
        4
      )
    end as dropoff_rate,
    case
      when count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1) = 0 then null
      else round(
        (count(distinct pus.user_id) filter (where pus.mastered_count >= 5))::numeric
        / (count(distinct pus.user_id) filter (where pus.read_count >= 1 or pus.mastered_count >= 1))::numeric,
        4
      )
    end as five_mastery_rate
  from per_user_section pus
  group by pus.section_id
  order by pus.section_id asc;
$$;

-- 2f. Day-7 retention by daily UTC signup cohort across [p_from .. p_to].
create or replace function public.admin_get_day7_retention(
  p_from date,
  p_to date
)
returns table (
  cohort_date date,
  cohort_size bigint,
  retained_day7 bigint,
  retention_rate numeric,
  is_mature boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  with cohort_users as (
    select
      p.id as user_id,
      (p.created_at at time zone 'UTC')::date as cohort_date
    from public.profiles p
    where (p.created_at at time zone 'UTC')::date between p_from and p_to
  ),
  active_days as (
    select distinct
      e.user_id,
      (e.created_at at time zone 'UTC')::date as active_date
    from public.events e
    where (e.created_at at time zone 'UTC')::date between (p_from + 7) and (p_to + 7)
    union
    select distinct
      qa.user_id,
      (qa.created_at at time zone 'UTC')::date as active_date
    from public.quiz_attempts qa
    where (qa.created_at at time zone 'UTC')::date between (p_from + 7) and (p_to + 7)
  ),
  cohort_dates as (
    select generate_series(p_from, p_to, interval '1 day')::date as cohort_date
  )
  select
    cd.cohort_date,
    coalesce(count(distinct cu.user_id), 0)::bigint as cohort_size,
    coalesce(count(distinct cu.user_id) filter (where ad.user_id is not null), 0)::bigint as retained_day7,
    case
      when count(distinct cu.user_id) = 0 then null
      else round(
        (count(distinct cu.user_id) filter (where ad.user_id is not null))::numeric
        / count(distinct cu.user_id)::numeric,
        4
      )
    end as retention_rate,
    ((cd.cohort_date + 7) <= (now() at time zone 'UTC')::date) as is_mature
  from cohort_dates cd
  left join cohort_users cu on cu.cohort_date = cd.cohort_date
  left join active_days ad
    on ad.user_id = cu.user_id
   and ad.active_date = cu.cohort_date + 7
  group by cd.cohort_date
  order by cd.cohort_date asc;
$$;

-- ============================================================================
-- 3. Default SQL Views (backing unbounded inspection, service_role only)
-- ============================================================================

create or replace view public.admin_daily_weekly_active_users_view
  with (security_invoker = true) as
  select * from public.admin_get_active_users(
    ((now() at time zone 'UTC')::date - 89),
    (now() at time zone 'UTC')::date
  );

create or replace view public.admin_new_users_daily_view
  with (security_invoker = true) as
  select * from public.admin_get_new_users_per_day(
    ((now() at time zone 'UTC')::date - 89),
    (now() at time zone 'UTC')::date
  );

create or replace view public.admin_signup_mastery_7d_view
  with (security_invoker = true) as
  select * from public.admin_get_signup_mastery_conversion(
    ((now() at time zone 'UTC')::date - 89),
    (now() at time zone 'UTC')::date
  );

create or replace view public.admin_formula_metrics_view
  with (security_invoker = true) as
  select * from public.admin_get_formula_stats(
    '1970-01-01T00:00:00Z'::timestamptz,
    now()
  );

create or replace view public.admin_section_dropoff_view
  with (security_invoker = true) as
  select * from public.admin_get_section_dropoff(
    '1970-01-01T00:00:00Z'::timestamptz,
    now(),
    null
  );

create or replace view public.admin_cohort_day7_retention_view
  with (security_invoker = true) as
  select * from public.admin_get_day7_retention(
    ((now() at time zone 'UTC')::date - 89),
    (now() at time zone 'UTC')::date
  );

-- ============================================================================
-- 4. Lock Down RPCs & Views to service_role ONLY
-- ============================================================================

revoke all on function public.admin_get_active_users(date, date) from public, anon, authenticated;
revoke all on function public.admin_get_new_users_per_day(date, date) from public, anon, authenticated;
revoke all on function public.admin_get_signup_mastery_conversion(date, date) from public, anon, authenticated;
revoke all on function public.admin_get_formula_stats(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_get_section_dropoff(timestamptz, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.admin_get_day7_retention(date, date) from public, anon, authenticated;

grant execute on function public.admin_get_active_users(date, date) to service_role;
grant execute on function public.admin_get_new_users_per_day(date, date) to service_role;
grant execute on function public.admin_get_signup_mastery_conversion(date, date) to service_role;
grant execute on function public.admin_get_formula_stats(timestamptz, timestamptz) to service_role;
grant execute on function public.admin_get_section_dropoff(timestamptz, timestamptz, jsonb) to service_role;
grant execute on function public.admin_get_day7_retention(date, date) to service_role;

revoke all on public.admin_daily_weekly_active_users_view from public, anon, authenticated;
revoke all on public.admin_new_users_daily_view from public, anon, authenticated;
revoke all on public.admin_signup_mastery_7d_view from public, anon, authenticated;
revoke all on public.admin_formula_metrics_view from public, anon, authenticated;
revoke all on public.admin_section_dropoff_view from public, anon, authenticated;
revoke all on public.admin_cohort_day7_retention_view from public, anon, authenticated;

grant select on public.admin_daily_weekly_active_users_view to service_role;
grant select on public.admin_new_users_daily_view to service_role;
grant select on public.admin_signup_mastery_7d_view to service_role;
grant select on public.admin_formula_metrics_view to service_role;
grant select on public.admin_section_dropoff_view to service_role;
grant select on public.admin_cohort_day7_retention_view to service_role;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00011_opt_in_leaderboard.sql
-- ──────────────────────────────────────────────────────────────
-- 00011_opt_in_leaderboard.sql
-- Adds explicit `leaderboard_opt_in` preference (default false) to `public.profiles`
-- and defines a read-only opt-in leaderboard view/RPC that strictly excludes users
-- unless `leaderboard_opt_in = true`, omitting emails and internal user UUIDs.

alter table public.profiles
  add column if not exists leaderboard_opt_in boolean not null default false;

create index if not exists profiles_leaderboard_opt_in_idx
  on public.profiles (leaderboard_opt_in)
  where leaderboard_opt_in = true;

-- Returns strictly opted-in users (`leaderboard_opt_in = true`), ranked by mastered count
-- then streak, without exposing internal UUIDs or email addresses.
create or replace function public.get_opt_in_leaderboard(p_limit int default 50)
returns table (
  rank_position bigint,
  display_name text,
  public_slug text,
  is_public boolean,
  mastered_count bigint,
  current_streak int,
  longest_streak int
)
language sql
stable
security definer
set search_path = public
as $$
  with mastered_counts as (
    select
      pr.user_id,
      count(*)::bigint as mastered_count
    from public.progress pr
    where pr.status = 'mastered'
    group by pr.user_id
  ),
  ranked as (
    select
      coalesce(nullif(trim(p.display_name), ''), '@' || coalesce(p.public_slug, 'learner')) as safe_name,
      p.public_slug,
      p.is_public,
      coalesce(mc.mastered_count, 0)::bigint as mastered_count,
      coalesce(s.current, 0)::int as current_streak,
      coalesce(s.longest, 0)::int as longest_streak,
      p.created_at
    from public.profiles p
    left join mastered_counts mc on mc.user_id = p.id
    left join public.streaks s on s.user_id = p.id
    where p.leaderboard_opt_in = true
  )
  select
    row_number() over (
      order by r.mastered_count desc, r.longest_streak desc, r.current_streak desc, r.created_at asc
    )::bigint as rank_position,
    r.safe_name as display_name,
    case when r.is_public then r.public_slug else null end as public_slug,
    r.is_public,
    r.mastered_count,
    r.current_streak,
    r.longest_streak
  from ranked r
  order by rank_position asc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

create or replace view public.opt_in_leaderboard_view
  with (security_invoker = true) as
  select * from public.get_opt_in_leaderboard(50);

revoke all on function public.get_opt_in_leaderboard(int) from public, anon, authenticated;
grant execute on function public.get_opt_in_leaderboard(int) to service_role;

revoke all on public.opt_in_leaderboard_view from public, anon, authenticated;
grant select on public.opt_in_leaderboard_view to service_role;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00012_security_hardening.sql
-- ──────────────────────────────────────────────────────────────
-- 00012_security_hardening.sql
-- Tightens column-level privileges on profiles, restricts direct events inserts,
-- and locks down formula_catalog mutations.

-- Prevent authenticated users from mutating immutable profile identity or cohort signup timestamps.
revoke update (id, created_at) on public.profiles from authenticated;

-- Prevent anonymous PostgREST queries on public profiles from reading private settings columns.
revoke select (timezone, leaderboard_opt_in, created_at) on public.profiles from anon;

-- Ensure formula_catalog is strictly read-only for clients.
revoke insert, update, delete on public.formula_catalog from public, anon, authenticated;

-- Constrain direct client inserts on public.events to known event types and bounded payload size.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'events_type_valid'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_type_valid
      check (
        type in (
          'page_view',
          'read_complete',
          'snippet_run',
          'snippet_edit',
          'quiz_start',
          'quiz_submit'
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'events_payload_size_valid'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_payload_size_valid
      check (pg_column_size(payload) <= 8192);
  end if;
end
$$;

-- ──────────────────────────────────────────────────────────────
-- FILE: 00013_create_feedback.sql
-- ──────────────────────────────────────────────────────────────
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

-- ──────────────────────────────────────────────────────────────
-- SEED: Ensure Softmax is registered in formula_catalog
-- ──────────────────────────────────────────────────────────────
insert into public.formula_catalog (formula_id, title, section_id, section_number, section_title)
values ('softmax', 'Softmax', 'probability-and-entropy', 2, 'Probability & Entropy')
on conflict (formula_id) do update
  set title = excluded.title,
      section_id = excluded.section_id,
      section_number = excluded.section_number,
      section_title = excluded.section_title,
      updated_at = now();
