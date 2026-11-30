import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'
import {
  buildSectionProgressSummaries,
  computeOverallMastery,
  type DashboardProgressRow,
  type OverallMasteryCounts,
  type SectionProgressSummary,
} from '@/lib/dashboard'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import {
  deleteAccountSchema,
  formatPublicDisplayName,
  isValidPublicSlug,
  profileSettingsSchema,
  selectTopSectionProgressBlocks,
  type LeaderboardEntry,
} from '@/lib/profile'
import type { EarnedBadgeItem } from '@/lib/server/dashboard-service'
import type { Database } from '@/types'

export interface ProfileSettingsRecord {
  display_name: string
  public_slug: string
  is_public: boolean
  leaderboard_opt_in?: boolean
  timezone: string
}

export interface ProfileRouteDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>
  getAdminClient: () => SupabaseClient<Database>
}

export interface ProfileRouteResult {
  status: number
  body: Record<string, unknown>
}

/**
 * Strictly non-PII public snapshot exposed at `/u/[slug]` and `/u/[slug]/opengraph-image`.
 * Never contains email, user UUID, raw events, quiz answers, or private review dates.
 */
export interface PublicProfileData {
  slug: string
  displayName: string
  mastery: OverallMasteryCounts
  sections: SectionProgressSummary[]
  topSections: SectionProgressSummary[]
  streak: {
    current: number
    longest: number
  }
  earnedBadges: EarnedBadgeItem[]
}

export interface PublicProfileLookupDeps {
  getAdminClient: () => SupabaseClient<Database>
  formulas?: readonly FormulaIndexEntry[]
  sections?: readonly SectionIndexEntry[]
}

/**
 * Reads the signed-in user's editable profile settings (`display_name`, `public_slug`, `is_public`).
 */
export async function getOwnProfileSettings(deps: ProfileRouteDeps): Promise<ProfileRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. SIGN IN OR START A GUEST SESSION TO EDIT SETTINGS.' },
    }
  }

  const admin = deps.getAdminClient()
  const { data, error } = await admin
    .from('profiles')
    .select('display_name, public_slug, is_public, leaderboard_opt_in, timezone')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    return { status: 500, body: { error: 'COULD NOT LOAD PROFILE SETTINGS. RELOAD THE PAGE.' } }
  }

  const record: ProfileSettingsRecord = {
    display_name: data?.display_name ?? '',
    public_slug: data?.public_slug ?? '',
    is_public: Boolean(data?.is_public),
    timezone: data?.timezone ?? 'Asia/Kolkata',
    ...(typeof data?.leaderboard_opt_in === 'boolean'
      ? { leaderboard_opt_in: data.leaderboard_opt_in }
      : {}),
  }

  return {
    status: 200,
    body: {
      profile: record,
    },
  }
}

/**
 * Validates and persists `display_name`, `public_slug`, `is_public`, and optional
 * `leaderboard_opt_in` for the authenticated user.
 */
export async function updateOwnProfileSettings(
  rawBody: unknown,
  deps: ProfileRouteDeps
): Promise<ProfileRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. SIGN IN OR START A GUEST SESSION BEFORE SAVING.' },
    }
  }

  const parsed = profileSettingsSchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error:
          parsed.error.issues[0]?.message ??
          'INVALID PROFILE SETTINGS. CHECK DISPLAY NAME AND SLUG AND SAVE AGAIN.',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    }
  }

  const hasLeaderboardOptIn = typeof parsed.data.leaderboard_opt_in === 'boolean'
  const selectColumns = hasLeaderboardOptIn
    ? 'display_name, public_slug, is_public, leaderboard_opt_in, timezone'
    : 'display_name, public_slug, is_public, timezone'

  const admin = deps.getAdminClient()
  const { data, error } = await admin
    .from('profiles')
    .upsert(
      {
        id: user.id,
        display_name: parsed.data.display_name,
        public_slug: parsed.data.public_slug,
        is_public: parsed.data.is_public,
        ...(hasLeaderboardOptIn ? { leaderboard_opt_in: parsed.data.leaderboard_opt_in } : {}),
      },
      { onConflict: 'id' }
    )
    .select(selectColumns)
    .single()

  if (error) {
    if (error.code === '23505') {
      return {
        status: 409,
        body: { error: 'SLUG ALREADY TAKEN. PICK ANOTHER HANDLE AND SAVE AGAIN.' },
      }
    }
    return {
      status: 500,
      body: { error: 'SETTINGS NOT SAVED. CHECK YOUR CONNECTION AND TRY AGAIN.' },
    }
  }

  const row = data as {
    display_name?: string | null
    public_slug?: string | null
    is_public?: boolean
    leaderboard_opt_in?: boolean
    timezone?: string
  } | null

  const resolvedRecord: ProfileSettingsRecord = {
    display_name: row?.display_name ?? parsed.data.display_name,
    public_slug: row?.public_slug ?? parsed.data.public_slug,
    is_public: Boolean(row?.is_public),
    timezone: row?.timezone ?? 'Asia/Kolkata',
    ...(typeof row?.leaderboard_opt_in === 'boolean'
      ? { leaderboard_opt_in: row.leaderboard_opt_in }
      : hasLeaderboardOptIn
        ? { leaderboard_opt_in: parsed.data.leaderboard_opt_in }
        : {}),
  }

  return {
    status: 200,
    body: {
      profile: resolvedRecord,
    },
  }
}

/**
 * Resolves a public profile snapshot strictly by `public_slug` AND `is_public = true`.
 * Returns `null` for non-public profiles (`is_public = false`), invalid slugs, or missing users
 * so routes cleanly return HTTP 404.
 */
export async function getPublicProfileBySlug(
  slug: string,
  deps: PublicProfileLookupDeps
): Promise<PublicProfileData | null> {
  const normalizedSlug = slug.trim().toLowerCase()
  if (!isValidPublicSlug(normalizedSlug)) {
    return null
  }

  const formulas = deps.formulas ?? FORMULAS_INDEX
  const sections = deps.sections ?? SECTIONS_INDEX
  const admin = deps.getAdminClient()

  const { data: profileRow, error: profileError } = await admin
    .from('profiles')
    .select('id, display_name, public_slug, is_public')
    .eq('public_slug', normalizedSlug)
    .eq('is_public', true)
    .maybeSingle()

  if (profileError || !profileRow || profileRow.is_public !== true || !profileRow.public_slug) {
    return null
  }

  const userId = profileRow.id

  const [progressRes, streakRes, userBadgesRes, badgesRes] = await Promise.all([
    admin.from('progress').select('formula_id, status').eq('user_id', userId),
    admin.from('streaks').select('current, longest').eq('user_id', userId).maybeSingle(),
    admin
      .from('user_badges')
      .select('badge_id, awarded_at')
      .eq('user_id', userId)
      .order('awarded_at', { ascending: false }),
    admin.from('badges').select('id, name, description'),
  ])

  const progressRows = (progressRes.data ?? []) as DashboardProgressRow[]
  const mastery = computeOverallMastery(formulas, progressRows)
  const sectionSummaries = buildSectionProgressSummaries(sections, formulas, progressRows)
  const topSections = selectTopSectionProgressBlocks(sectionSummaries, 3)

  const badgeCatalog = new Map((badgesRes.data ?? []).map((b) => [b.id, b]))
  const earnedBadges: EarnedBadgeItem[] = (userBadgesRes.data ?? []).map((award) => {
    const meta = badgeCatalog.get(award.badge_id)
    return {
      id: award.badge_id,
      name: meta?.name ?? award.badge_id.toUpperCase(),
      description: meta?.description ?? 'Milestone unlocked.',
      awardedAt: award.awarded_at,
    }
  })

  return {
    slug: profileRow.public_slug,
    displayName: formatPublicDisplayName(profileRow.display_name, profileRow.public_slug),
    mastery,
    sections: sectionSummaries,
    topSections,
    streak: {
      current: streakRes.data?.current ?? 0,
      longest: streakRes.data?.longest ?? 0,
    },
    earnedBadges,
  }
}

export interface UserExportResult {
  status: number
  body: Record<string, unknown>
}

/**
 * Exports all personal user records (profile, progress, events, and quiz_attempts,
 * plus streaks & badges) as portable JSON for the verified signed-in user.
 */
export async function exportUserData(
  deps: ProfileRouteDeps,
  now: Date = new Date()
): Promise<UserExportResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. SIGN IN OR START A GUEST SESSION TO EXPORT DATA.' },
    }
  }

  const admin = deps.getAdminClient()

  const [profileRes, progressRes, eventsRes, quizAttemptsRes, streakRes, badgesRes, presenceRes] =
    await Promise.all([
      admin
        .from('profiles')
        .select(
          'id, display_name, public_slug, is_public, leaderboard_opt_in, timezone, created_at'
        )
        .eq('id', user.id)
        .maybeSingle(),
      admin
        .from('progress')
        .select(
          'formula_id, status, quiz_best, first_read_at, practiced_at, mastered_at, last_reviewed_at, next_review_at, review_interval_days, is_decayed, review_count'
        )
        .eq('user_id', user.id)
        .order('formula_id', { ascending: true }),
      admin
        .from('events')
        .select('id, formula_id, type, payload, client_event_id, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      admin
        .from('quiz_attempts')
        .select('id, formula_id, answers, score, passed, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      admin
        .from('streaks')
        .select('current, longest, last_active_date, freezes_available, freeze_refilled_on')
        .eq('user_id', user.id)
        .maybeSingle(),
      admin
        .from('user_badges')
        .select('badge_id, awarded_at')
        .eq('user_id', user.id)
        .order('awarded_at', { ascending: false }),
      (async () => {
        try {
          return await admin
            .from('presence')
            .select('user_id, last_seen_at, opted_out')
            .eq('user_id', user.id)
            .maybeSingle()
        } catch {
          return { data: null, error: null }
        }
      })(),
    ])

  const firstError =
    profileRes.error ??
    progressRes.error ??
    eventsRes.error ??
    quizAttemptsRes.error ??
    streakRes.error ??
    badgesRes.error

  if (firstError) {
    return {
      status: 500,
      body: { error: 'EXPORT FAILED. WAIT A MOMENT AND CLICK EXPORT MY DATA AGAIN.' },
    }
  }

  return {
    status: 200,
    body: {
      exportedAt: now.toISOString(),
      account: {
        id: user.id,
      },
      profile: profileRes.data ?? null,
      progress: progressRes.data ?? [],
      events: eventsRes.data ?? [],
      quiz_attempts: quizAttemptsRes.data ?? [],
      streaks: streakRes.data ?? null,
      user_badges: badgesRes.data ?? [],
      presence: presenceRes?.data ?? null,
    },
  }
}

/**
 * Deletes the authenticated Supabase Auth user (`auth.admin.deleteUser`) after validating
 * exact typed confirmation. Foreign keys with `ON DELETE CASCADE` cascade across
 * `profiles`, `progress`, `events`, `quiz_attempts`, `streaks`, `user_badges`, and `formula_votes`.
 */
export async function deleteUserAccount(
  rawBody: unknown,
  deps: ProfileRouteDeps
): Promise<ProfileRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. SIGN IN FIRST TO DELETE THIS ACCOUNT.' },
    }
  }

  const parsed = deleteAccountSchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error:
          parsed.error.issues[0]?.message ??
          'CONFIRMATION REQUIRED. TYPE "DELETE MY ACCOUNT" EXACTLY.',
      },
    }
  }

  const admin = deps.getAdminClient()
  try {
    await admin.from('presence').delete().eq('user_id', user.id)
  } catch {
    // Cascade on auth.users deletion also removes presence rows.
  }
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) {
    return {
      status: 500,
      body: { error: 'ACCOUNT NOT DELETED. RETRY DELETION IN A MOMENT.' },
    }
  }

  return {
    status: 200,
    body: {
      deleted: true,
      userId: user.id,
    },
  }
}

/**
 * Fetches opted-in leaderboard rows strictly filtered to `leaderboard_opt_in = true`.
 * Returns empty list safely when Supabase isn't configured or no learners have opted in.
 */
export async function getOptInLeaderboard(deps: {
  getAdminClient: () => SupabaseClient<Database>
  limit?: number
}): Promise<LeaderboardEntry[]> {
  const admin = deps.getAdminClient()
  const limit = Math.max(1, Math.min(100, deps.limit ?? 50))
  const { data, error } = await admin.rpc('get_opt_in_leaderboard', { p_limit: limit })
  if (error || !data) {
    return []
  }

  return data.map((row, idx) => {
    const safeSlug = row.is_public && row.public_slug ? row.public_slug : null
    const fallbackSlug = row.public_slug ?? `learner-${idx + 1}`
    return {
      rank: Number(row.rank_position ?? idx + 1),
      displayName: formatPublicDisplayName(row.display_name, fallbackSlug),
      publicSlug: safeSlug,
      isPublic: Boolean(row.is_public),
      masteredCount: Number(row.mastered_count ?? 0),
      currentStreak: Number(row.current_streak ?? 0),
      longestStreak: Number(row.longest_streak ?? 0),
    }
  })
}
