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
