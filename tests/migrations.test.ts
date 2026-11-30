import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations')

function loadMigrations(): { files: string[]; combinedSql: string } {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b))

  const combinedSql = files.map((f) => readFileSync(join(MIGRATIONS_DIR, f), 'utf-8')).join('\n')

  return { files, combinedSql }
}

const REQUIRED_TABLES = [
  'profiles',
  'progress',
  'events',
  'quiz_attempts',
  'streaks',
  'badges',
  'user_badges',
  'formula_votes',
] as const

describe('Supabase SQL migrations & RLS policies', () => {
  it('defines all 8 required tables and enables RLS on every table', () => {
    const { files, combinedSql } = loadMigrations()
    expect(files.length).toBeGreaterThanOrEqual(7)

    for (const table of REQUIRED_TABLES) {
      expect(combinedSql).toMatch(new RegExp(`create table public\\.${table}\\b`, 'i'))
      expect(combinedSql).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security;`, 'i')
      )
    }
  })

  it('defines profiles defaults, public_slug uniqueness, and auth.users signup trigger', () => {
    const { combinedSql } = loadMigrations()

    expect(combinedSql).toMatch(/id uuid primary key references auth\.users/i)
    expect(combinedSql).toMatch(/public_slug text unique/i)
    expect(combinedSql).toMatch(/is_public boolean not null default false/i)
    expect(combinedSql).toMatch(/timezone text not null default 'Asia\/Kolkata'/i)
    expect(combinedSql).toMatch(/create or replace function public\.handle_new_user\(\)/i)
    expect(combinedSql).toMatch(
      /create trigger on_auth_user_created\s+after insert on auth\.users/i
    )
  })

  it('defines progress enum, events idempotency & indexes, streaks freezes, and PKs', () => {
    const { combinedSql } = loadMigrations()

    expect(combinedSql).toMatch(
      /create type public\.progress_status as enum\s*\(\s*'unseen',\s*'read',\s*'practiced',\s*'mastered'\s*\)/i
    )
    expect(combinedSql).toMatch(/primary key \(user_id, formula_id\)/i)
    expect(combinedSql).toMatch(/id bigint generated always as identity primary key/i)
    expect(combinedSql).toMatch(/unique \(user_id, client_event_id\)/i)
    expect(combinedSql).toMatch(/on public\.events \(user_id, created_at\)/i)
    expect(combinedSql).toMatch(/on public\.events \(formula_id, type\)/i)
    expect(combinedSql).toMatch(/freezes_available int not null default 1/i)
    expect(combinedSql).toMatch(/review_interval_days int not null default 1/i)
    expect(combinedSql).toMatch(/is_decayed boolean not null default false/i)
    expect(combinedSql).toMatch(/primary key \(user_id, badge_id\)/i)
    expect(combinedSql).toMatch(/primary key \(user_id, topic\)/i)
  })

  it('allows client insert ONLY on events and blocks direct client writes to progress, streaks, user_badges, and quiz_attempts', () => {
    const rlsSql = readFileSync(join(MIGRATIONS_DIR, '00007_rls_policies.sql'), 'utf-8')

    // Events allow client insert of own events only
    expect(rlsSql).toMatch(
      /create policy "events_insert_own"\s+on public\.events\s+for insert\s+with check \(auth\.uid\(\) = user_id\)/i
    )

    // No client insert/update/delete policies on server-owned tables
    for (const protectedTable of [
      'progress',
      'streaks',
      'user_badges',
      'quiz_attempts',
      'badges',
      'formula_votes',
    ]) {
      expect(rlsSql).not.toMatch(
        new RegExp(`on public\\.${protectedTable}\\s+for (insert|update|delete|all)`, 'i')
      )
    }

    // Profiles readable publicly only when is_public = true
    expect(rlsSql).toMatch(
      /create policy "profiles_select_public"\s+on public\.profiles\s+for select\s+using \(is_public = true\)/i
    )
  })

  it('documents every RLS policy with an explanatory SQL comment', () => {
    const rlsSql = readFileSync(join(MIGRATIONS_DIR, '00007_rls_policies.sql'), 'utf-8')
    const lines = rlsSql.split(/\r?\n/)

    const policyLineIndices = lines
      .map((line, index) => (/^create policy\b/i.test(line.trim()) ? index : -1))
      .filter((idx) => idx >= 0)

    expect(policyLineIndices.length).toBe(11)

    for (const idx of policyLineIndices) {
      const prevLine = lines[idx - 1]?.trim() ?? ''
      expect(prevLine.startsWith('--')).toBe(true)
    }
  })

  it('defines admin analytics views, parameterized RPCs, and service_role-only permissions', () => {
    const adminSql = readFileSync(join(MIGRATIONS_DIR, '00010_admin_analytics.sql'), 'utf-8')

    expect(adminSql).toMatch(/create table public\.formula_catalog/i)
    expect(adminSql).toMatch(/alter table public\.formula_catalog enable row level security;/i)

    const requiredFunctions = [
      'admin_get_active_users',
      'admin_get_new_users_per_day',
      'admin_get_signup_mastery_conversion',
      'admin_get_formula_stats',
      'admin_get_section_dropoff',
      'admin_get_day7_retention',
    ]

    for (const fnName of requiredFunctions) {
      expect(adminSql).toMatch(new RegExp(`create or replace function public\\.${fnName}\\b`, 'i'))
      expect(adminSql).toMatch(
        new RegExp(
          `revoke all on function public\\.${fnName}.*from public, anon, authenticated;`,
          'i'
        )
      )
      expect(adminSql).toMatch(
        new RegExp(`grant execute on function public\\.${fnName}.*to service_role;`, 'i')
      )
    }

    const requiredViews = [
      'admin_daily_weekly_active_users_view',
      'admin_new_users_daily_view',
      'admin_signup_mastery_7d_view',
      'admin_formula_metrics_view',
      'admin_section_dropoff_view',
      'admin_cohort_day7_retention_view',
    ]

    for (const viewName of requiredViews) {
      expect(adminSql).toMatch(new RegExp(`create or replace view public\\.${viewName}\\b`, 'i'))
      expect(adminSql).toMatch(
        new RegExp(`revoke all on public\\.${viewName} from public, anon, authenticated;`, 'i')
      )
      expect(adminSql).toMatch(
        new RegExp(`grant select on public\\.${viewName} to service_role;`, 'i')
      )
    }

    expect(adminSql).toMatch(/>=\s*20/i)
    expect(adminSql).toMatch(/<\s*0\.4/i)
  })

  it('adds opt-in leaderboard_opt_in default false and preserves cascade delete across all user tables', () => {
    const { combinedSql } = loadMigrations()
    const leaderboardSql = readFileSync(
      join(MIGRATIONS_DIR, '00011_opt_in_leaderboard.sql'),
      'utf-8'
    )

    expect(leaderboardSql).toMatch(
      /add column if not exists leaderboard_opt_in boolean not null default false/i
    )
    expect(leaderboardSql).toMatch(/where p\.leaderboard_opt_in = true/i)
    expect(leaderboardSql).toMatch(
      /revoke all on function public\.get_opt_in_leaderboard.*from public, anon, authenticated;/i
    )
    expect(leaderboardSql).toMatch(
      /grant execute on function public\.get_opt_in_leaderboard.*to service_role;/i
    )

    // Verify cascade deletion from auth.users -> profiles -> every child user table
    for (const cascadedRef of [
      /references auth\.users \(id\) on delete cascade/i,
      /user_id uuid not null references public\.profiles \(id\) on delete cascade/i,
      /user_id uuid primary key references public\.profiles \(id\) on delete cascade/i,
    ]) {
      expect(combinedSql).toMatch(cascadedRef)
    }
  })

  it('defines public.community_stats() as SECURITY DEFINER returning only integer aggregate columns', () => {
    const communitySql = readFileSync(join(MIGRATIONS_DIR, '00014_community_stats.sql'), 'utf-8')

    expect(communitySql).toMatch(/create or replace function public\.community_stats\(\)/i)
    expect(communitySql).toMatch(/security definer/i)
    expect(communitySql).toMatch(/set search_path = public/i)
    expect(communitySql).toMatch(/grant execute on function public\.community_stats\(\) to anon, authenticated;/i)

    const returnsMatch = communitySql.match(/returns table\s*\(([\s\S]*?)\)\s*language/i)
    expect(returnsMatch).not.toBeNull()
    const returnCols = (returnsMatch?.[1] ?? '')
      .split(',')
      .map((col) => col.trim())
      .filter(Boolean)

    expect(returnCols).toEqual([
      'learners_total integer',
      'learners_7d integer',
      'formulas_mastered_total integer',
      'sessions_today integer',
    ])
  })

  it('defines public.presence (RLS with no client policies), profiles.count_me_in_live, and public.community_live()', () => {
    const liveSql = readFileSync(join(MIGRATIONS_DIR, '00015_learning_eye.sql'), 'utf-8')

    expect(liveSql).toMatch(/create table if not exists public\.presence/i)
    expect(liveSql).toMatch(/create index if not exists presence_last_seen_at_idx\s+on public\.presence \(last_seen_at\)/i)
    expect(liveSql).toMatch(/alter table public\.presence enable row level security;/i)
    expect(liveSql).not.toMatch(/create policy .* on public\.presence/i)
    expect(liveSql).toMatch(/add column if not exists count_me_in_live boolean not null default true/i)
    expect(liveSql).toMatch(/create or replace function public\.community_live\(\)/i)
    expect(liveSql).toMatch(/security definer/i)
    expect(liveSql).toMatch(/set search_path = public/i)
    expect(liveSql).toMatch(/grant execute on function public\.community_live\(\) to anon, authenticated;/i)

    const returnsMatch = liveSql.match(/returns table\s*\(([\s\S]*?)\)\s*language/i)
    expect(returnsMatch).not.toBeNull()
    const returnCols = (returnsMatch?.[1] ?? '')
      .split(',')
      .map((col) => col.trim())
      .filter(Boolean)

    expect(returnCols).toEqual([
      'active_now integer',
      'visitors_today integer',
      'learners_today integer',
      'mastered_24h integer',
      'learners_by_hour integer[]',
    ])
  })

  it('extends public.feedback with rating, formula_id, source, viewport_bucket, and handled_at without weakening RLS', () => {
    const feedbackExtSql = readFileSync(join(MIGRATIONS_DIR, '00016_review_feedback.sql'), 'utf-8')

    expect(feedbackExtSql).toMatch(/alter table public\.feedback/i)
    expect(feedbackExtSql).toMatch(/rating smallint check \(rating is null or \(rating between 1 and 5\)\)/i)
    expect(feedbackExtSql).toMatch(/formula_id text/i)
    expect(feedbackExtSql).toMatch(/source in \('feedback_page', 'review_page', 'review_complete'\)/i)
    expect(feedbackExtSql).toMatch(/viewport_bucket in \('mobile', 'tablet', 'desktop'\)/i)
    expect(feedbackExtSql).toMatch(/handled_at timestamptz/i)
    expect(feedbackExtSql).not.toMatch(/grant\s+(select|update|delete)\s+on\s+public\.feedback/i)
  })
})
