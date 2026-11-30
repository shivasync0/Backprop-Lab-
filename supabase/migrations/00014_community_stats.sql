-- 00014_community_stats.sql
-- Adds public.community_stats() returning a single row of aggregate integer counters
-- for the header Community Pulse indicator.
--
-- Security & Privacy:
-- - SECURITY DEFINER with fixed search_path = public so anon/authenticated callers
--   can fetch aggregate counts without any SELECT access to raw events or progress rows.
-- - Never returns user_id, email, or display_name values.
-- - Limitation: ADMIN_EMAILS is configured in the Next.js server environment rather than
--   a Postgres table, so admin accounts are not excluded inside this SQL aggregate.

create or replace function public.community_stats()
returns table (
  learners_total integer,
  learners_7d integer,
  formulas_mastered_total integer,
  sessions_today integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (
      select count(distinct e.user_id)::integer
      from public.events e
      where e.type = 'page_view'
    ) as learners_total,
    (
      select count(distinct e.user_id)::integer
      from public.events e
      where e.created_at >= now() - interval '7 days'
    ) as learners_7d,
    (
      select count(*)::integer
      from public.progress p
      where p.status = 'mastered'
    ) as formulas_mastered_total,
    (
      select count(distinct e.user_id)::integer
      from public.events e
      where e.created_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
    ) as sessions_today;
$$;

revoke all on function public.community_stats() from public;
grant execute on function public.community_stats() to anon, authenticated;
