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
  formatPublicDisplayName,
  isValidPublicSlug,
  profileSettingsSchema,
  selectTopSectionProgressBlocks,
} from '@/lib/profile'
import type { EarnedBadgeItem } from '@/lib/server/dashboard-service'
import type { Database } from '@/types'

export interface ProfileSettingsRecord {
  display_name: string
  public_slug: string
  is_public: boolean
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
    return { status: 401, body: { error: 'Authentication required' } }
  }

  const admin = deps.getAdminClient()
  const { data, error } = await admin
    .from('profiles')
    .select('display_name, public_slug, is_public, timezone')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    return { status: 500, body: { error: 'Failed to load profile settings' } }
  }

  return {
    status: 200,
    body: {
      profile: {
        display_name: data?.display_name ?? '',
        public_slug: data?.public_slug ?? '',
        is_public: Boolean(data?.is_public),
        timezone: data?.timezone ?? 'Asia/Kolkata',
      } satisfies ProfileSettingsRecord,
    },
  }
}

/**
 * Validates and persists `display_name`, `public_slug`, and `is_public` for the authenticated user.
 */
export async function updateOwnProfileSettings(
  rawBody: unknown,
  deps: ProfileRouteDeps
): Promise<ProfileRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return { status: 401, body: { error: 'Authentication required' } }
  }

  const parsed = profileSettingsSchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: parsed.error.issues[0]?.message ?? 'Invalid profile settings',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    }
  }

  const admin = deps.getAdminClient()
  const { data, error } = await admin
    .from('profiles')
    .upsert(
      {
        id: user.id,
        display_name: parsed.data.display_name,
        public_slug: parsed.data.public_slug,
        is_public: parsed.data.is_public,
      },
      { onConflict: 'id' }
    )
    .select('display_name, public_slug, is_public, timezone')
    .single()

  if (error) {
    if (error.code === '23505') {
      return {
        status: 409,
        body: { error: 'That public slug is already taken. Choose another.' },
      }
    }
    return { status: 500, body: { error: 'Failed to update profile settings' } }
  }

  return {
    status: 200,
    body: {
      profile: {
        display_name: data?.display_name ?? parsed.data.display_name,
        public_slug: data?.public_slug ?? parsed.data.public_slug,
        is_public: Boolean(data?.is_public),
        timezone: data?.timezone ?? 'Asia/Kolkata',
      } satisfies ProfileSettingsRecord,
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
