-- 00015_learning_eye.sql
-- Adds public.presence (service-role only), profiles.count_me_in_live opt-out preference,
-- and public.community_live() SECURITY DEFINER RPC for the Learning Eye header indicator.
--
-- Security & Privacy:
-- - public.presence has RLS enabled with NO client policies (only service_role reads/writes).
-- - public.community_live() never returns user_ids, names, or emails, and excludes users
--   who opted out (profiles.count_me_in_live = false or presence.opted_out = true).
-- - Limitation: ADMIN_EMAILS is configured in the Next.js server environment rather than
--   a Postgres table, so admin accounts are not excluded inside this SQL aggregate.

create table if not exists public.presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  opted_out boolean not null default false
);

create index if not exists presence_last_seen_at_idx
  on public.presence (last_seen_at);

alter table public.presence enable row level security;

revoke all on public.presence from public, anon, authenticated;

alter table public.profiles
  add column if not exists count_me_in_live boolean not null default true;

create or replace function public.community_live()
returns table (
  active_now integer,
  visitors_today integer,
  learners_today integer,
  mastered_24h integer,
  learners_by_hour integer[]
)
language sql
stable
security definer
set search_path = public
as $$
  with opted_out_users as (
    select p.id as user_id
    from public.profiles p
    where p.count_me_in_live = false
    union
    select pr.user_id
    from public.presence pr
    where pr.opted_out = true
  ),
  ist_midnight as (
    select (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata') as ts
  ),
  hour_buckets as (
    select
      gs.offset_hr,
      date_trunc('hour', now()) - make_interval(hours => gs.offset_hr) as bucket_start,
      date_trunc('hour', now()) - make_interval(hours => gs.offset_hr - 1) as bucket_end
    from generate_series(23, 0, -1) as gs(offset_hr)
  ),
  hourly_counts as (
    select
      hb.offset_hr,
      (
        select count(distinct e.user_id)::integer
        from public.events e
        where e.type in ('read_complete', 'snippet_run', 'quiz_submit')
          and e.created_at >= hb.bucket_start
          and e.created_at < hb.bucket_end
          and not exists (
            select 1 from opted_out_users o where o.user_id = e.user_id
          )
      ) as learner_count
    from hour_buckets hb
    order by hb.offset_hr desc
  )
  select
    (
      select count(distinct pr.user_id)::integer
      from public.presence pr
      where pr.last_seen_at >= now() - interval '5 minutes'
        and pr.opted_out = false
        and not exists (
          select 1 from public.profiles p where p.id = pr.user_id and p.count_me_in_live = false
        )
    ) as active_now,
    (
      select count(distinct e.user_id)::integer
      from public.events e, ist_midnight m
      where e.type = 'page_view'
        and e.created_at >= m.ts
        and not exists (
          select 1 from opted_out_users o where o.user_id = e.user_id
        )
    ) as visitors_today,
    (
      select count(distinct e.user_id)::integer
      from public.events e, ist_midnight m
      where e.type in ('read_complete', 'snippet_run', 'quiz_submit')
        and e.created_at >= m.ts
        and not exists (
          select 1 from opted_out_users o where o.user_id = e.user_id
        )
    ) as learners_today,
    (
      select count(*)::integer
      from public.progress prog
      where prog.status = 'mastered'
        and prog.mastered_at >= now() - interval '24 hours'
        and not exists (
          select 1 from opted_out_users o where o.user_id = prog.user_id
        )
    ) as mastered_24h,
    (
      select coalesce(array_agg(hc.learner_count order by hc.offset_hr desc), array_fill(0, array[24]))
      from hourly_counts hc
    ) as learners_by_hour;
$$;

revoke all on function public.community_live() from public;
grant execute on function public.community_live() to anon, authenticated;
