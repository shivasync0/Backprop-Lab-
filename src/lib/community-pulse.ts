export const COMMUNITY_PULSE_MIN_LEARNERS = 25
export const COMMUNITY_PULSE_POLL_INTERVAL_MS = 5 * 60 * 1000
export const COMMUNITY_PULSE_ANIMATION_DURATION_MS = 600

export interface CommunityStatsAvailable {
  available: true
  learners_total: number
  learners_7d: number
  formulas_mastered_total: number
  sessions_today: number
}

export interface CommunityStatsUnavailable {
  available: false
}

export type CommunityStatsResponse = CommunityStatsAvailable | CommunityStatsUnavailable

/**
 * Formats an integer count compactly without ever rounding up or padding:
 * - < 1000: exact integer ("0", "128", "999")
 * - 1000..9999: floored tenths with "k" ("1k", "1.2k", "9.9k")
 * - >= 10000: floored integer thousands with "k" ("10k", "15k")
 */
export function formatCompactCount(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
  if (safe < 1000) {
    return String(safe)
  }
  if (safe < 10_000) {
    const tenths = Math.floor(safe / 100) / 10
    return `${tenths % 1 === 0 ? tenths.toFixed(0) : tenths.toFixed(1)}k`
  }
  return `${Math.floor(safe / 1000)}k`
}

export function shouldShowCompactCount(learnersTotal: number): boolean {
  return Number.isFinite(learnersTotal) && learnersTotal >= COMMUNITY_PULSE_MIN_LEARNERS
}
