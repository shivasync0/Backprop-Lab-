import { z } from 'zod'
import type { SectionProgressSummary } from '@/lib/dashboard'

export const PUBLIC_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const DELETE_ACCOUNT_CONFIRMATION = 'DELETE MY ACCOUNT'

export const RESERVED_PUBLIC_SLUGS = new Set([
  'admin',
  'analytics',
  'api',
  'auth',
  'dashboard',
  'design',
  'leaderboard',
  'learn',
  'null',
  'privacy',
  'profile',
  'review',
  'settings',
  'undefined',
  'user',
  'u',
])

export const profileSettingsSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, 'Display name is required')
    .max(60, 'Display name must be 60 characters or fewer'),
  public_slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Public slug must be at least 3 characters')
    .max(40, 'Public slug must be 40 characters or fewer')
    .regex(PUBLIC_SLUG_REGEX, 'Slug must use lowercase letters, numbers, and hyphens only')
    .refine((slug) => !RESERVED_PUBLIC_SLUGS.has(slug), 'That slug is reserved'),
  is_public: z.boolean(),
  leaderboard_opt_in: z.boolean().optional(),
})

export const deleteAccountSchema = z.object({
  confirmation: z
    .string()
    .trim()
    .refine(
      (value) => value === DELETE_ACCOUNT_CONFIRMATION,
      `Type "${DELETE_ACCOUNT_CONFIRMATION}" to confirm account deletion`
    ),
})

export type ProfileSettingsInput = z.infer<typeof profileSettingsSchema>
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>

export interface LeaderboardEntry {
  rank: number
  displayName: string
  publicSlug: string | null
  isPublic: boolean
  masteredCount: number
  currentStreak: number
  longestStreak: number
}

export interface ShareCopyInput {
  origin: string
  slug: string
  mastered: number
  total: number
  currentStreak: number
}

export interface ShareCopyOutput {
  profileUrl: string
  postText: string
  xShareUrl: string
}

/**
 * Normalizes arbitrary user text into a safe URL slug candidate.
 */
export function normalizeSlugInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

/**
 * Checks whether a slug matches public profile routing requirements cleanly before DB queries.
 */
export function isValidPublicSlug(slug: string): boolean {
  const normalized = slug.trim().toLowerCase()
  return (
    normalized.length >= 3 &&
    normalized.length <= 40 &&
    PUBLIC_SLUG_REGEX.test(normalized) &&
    !RESERVED_PUBLIC_SLUGS.has(normalized)
  )
}

/**
 * Returns the top N (default 3) section ProgressBlock summaries ranked by mastered count,
 * in-progress activity, authored formula count, and section order.
 */
export function selectTopSectionProgressBlocks(
  sections: readonly SectionProgressSummary[],
  limit = 3
): SectionProgressSummary[] {
  return [...sections]
    .sort((a, b) => {
      if (b.counts.mastered !== a.counts.mastered) {
        return b.counts.mastered - a.counts.mastered
      }
      const aActivity = a.counts.practiced + a.counts.read
      const bActivity = b.counts.practiced + b.counts.read
      if (bActivity !== aActivity) {
        return bActivity - aActivity
      }
      const aHasFormulas = a.counts.total > 0 ? 1 : 0
      const bHasFormulas = b.counts.total > 0 ? 1 : 0
      if (bHasFormulas !== aHasFormulas) {
        return bHasFormulas - aHasFormulas
      }
      return a.section.number - b.section.number
    })
    .slice(0, Math.max(0, limit))
}

/**
 * Formats non-PII public display label without exposing internal user IDs or email addresses.
 */
export function formatPublicDisplayName(
  displayName: string | null | undefined,
  slug: string
): string {
  const trimmed = displayName?.trim()
  if (trimmed && trimmed.length > 0 && !trimmed.includes('@')) {
    return trimmed
  }
  return `@${slug}`
}

/**
 * Builds canonical `/u/[slug]` URL and prefilled share post copy.
 */
export function buildPublicProfileShareCopy(input: ShareCopyInput): ShareCopyOutput {
  const cleanOrigin = input.origin.replace(/\/+$/, '')
  const profileUrl = `${cleanOrigin}/u/${input.slug}`
  const streakNote = input.currentStreak > 0 ? ` (${input.currentStreak}-day streak)` : ''
  const postText = `Mastered ${input.mastered}/${input.total} ML & RL formulas on Backprop Lab${streakNote} — verified by server-graded checks: ${profileUrl}`
  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(postText)}`

  return {
    profileUrl,
    postText,
    xShareUrl,
  }
}
