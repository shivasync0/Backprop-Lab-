import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ALL_BADGES,
  evaluateEligibleBadges,
  type AwardedBadgePayload,
  type BadgeEvaluationProgressRow,
} from '@/lib/badges'
import type { SectionIndexEntry } from '@/lib/content-validator'
import { DEFAULT_USER_TIMEZONE, resolveSafeTimeZone } from '@/lib/dashboard'
import { SECTIONS_INDEX } from '@/lib/generated/sections'
import {
  computeUpdatedStreak,
  type QualifyingEventKind,
  type StreakStateInput,
  type StreakUpdateResult,
} from '@/lib/streaks'
import type { Database } from '@/types'

export interface QualifyingActivityOptions {
  now?: Date
  sections?: readonly SectionIndexEntry[]
}

export interface QualifyingActivityResult {
  streak: StreakUpdateResult
  awardedBadges: AwardedBadgePayload[]
}

/**
 * Server function invoked after any qualifying event (`read_complete`, `snippet_run`, passed quiz):
 * 1. Resolves the user's timezone (`profiles.timezone`, default `Asia/Kolkata`).
 * 2. Updates `streaks` with local calendar day rules & 7-day freeze refill (cap 1).
 * 3. Evaluates and idempotently awards newly unlocked badges in `user_badges`.
 */
export async function recordQualifyingActivity(
  admin: SupabaseClient<Database>,
  userId: string,
  eventKind: QualifyingEventKind,
  options: QualifyingActivityOptions = {}
): Promise<QualifyingActivityResult> {
  const nowDate = options.now ?? new Date()
  const nowIso = nowDate.toISOString()
  const sections = options.sections ?? SECTIONS_INDEX

  const [profileRes, streakRes, progressRes, userBadgesRes, snippetRunRes] = await Promise.all([
    admin.from('profiles').select('timezone').eq('id', userId).maybeSingle(),
    admin
      .from('streaks')
      .select('current, longest, last_active_date, freezes_available, freeze_refilled_on')
      .eq('user_id', userId)
      .maybeSingle(),
    admin.from('progress').select('formula_id, status, first_read_at').eq('user_id', userId),
    admin.from('user_badges').select('badge_id').eq('user_id', userId),
    eventKind === 'snippet_run'
      ? Promise.resolve({ data: [{ id: 1 }], error: null })
      : admin.from('events').select('id').eq('user_id', userId).eq('type', 'snippet_run').limit(1),
  ])

  const timeZone = resolveSafeTimeZone(profileRes.data?.timezone ?? DEFAULT_USER_TIMEZONE)

  const prevStreak: StreakStateInput | null = streakRes.data
    ? {
        current: streakRes.data.current,
        longest: streakRes.data.longest,
        lastActiveDate: streakRes.data.last_active_date,
        freezesAvailable: streakRes.data.freezes_available,
        freezeRefilledOn: streakRes.data.freeze_refilled_on,
      }
    : null

  const updatedStreak = computeUpdatedStreak(prevStreak, nowDate, timeZone)

  await admin.from('streaks').upsert(
    {
      user_id: userId,
      current: updatedStreak.current,
      longest: updatedStreak.longest,
      last_active_date: updatedStreak.lastActiveDate,
      freezes_available: updatedStreak.freezesAvailable,
      freeze_refilled_on: updatedStreak.freezeRefilledOn,
    },
    { onConflict: 'user_id' }
  )

  const eligible = evaluateEligibleBadges({
    eventKind,
    progressRows: (progressRes.data ?? []) as BadgeEvaluationProgressRow[],
    hasSnippetRunEvent: (snippetRunRes.data?.length ?? 0) > 0,
    streak: {
      current: updatedStreak.current,
      longest: updatedStreak.longest,
    },
    sections,
  })

  const alreadyEarnedIds = new Set((userBadgesRes.data ?? []).map((row) => row.badge_id))
  const toAward = eligible.filter((badge) => !alreadyEarnedIds.has(badge.id))

  if (toAward.length === 0) {
    return { streak: updatedStreak, awardedBadges: [] }
  }

  // Ensure badge catalog entries exist before inserting user_badges FK rows
  const catalogRows = (sections === SECTIONS_INDEX ? ALL_BADGES : toAward).filter((b) =>
    toAward.some((a) => a.id === b.id)
  )
  await admin.from('badges').upsert(
    catalogRows.map((b) => ({ id: b.id, name: b.name, description: b.description })),
    { onConflict: 'id', ignoreDuplicates: true }
  )

  const { data: insertedAwards, error: awardError } = await admin
    .from('user_badges')
    .upsert(
      toAward.map((badge) => ({
        user_id: userId,
        badge_id: badge.id,
        awarded_at: nowIso,
      })),
      {
        onConflict: 'user_id,badge_id',
        ignoreDuplicates: true,
      }
    )
    .select('badge_id, awarded_at')

  if (awardError) {
    return { streak: updatedStreak, awardedBadges: [] }
  }

  const badgeById = new Map(toAward.map((b) => [b.id, b]))
  const awardedBadges: AwardedBadgePayload[] = []

  for (const row of insertedAwards ?? []) {
    const def = badgeById.get(row.badge_id)
    if (!def) continue
    awardedBadges.push({
      id: def.id,
      name: def.name,
      description: def.description,
      awardedAt: row.awarded_at ?? nowIso,
    })
  }

  return { streak: updatedStreak, awardedBadges }
}
