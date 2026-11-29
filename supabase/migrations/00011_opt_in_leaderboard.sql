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
