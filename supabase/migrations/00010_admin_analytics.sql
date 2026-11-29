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
