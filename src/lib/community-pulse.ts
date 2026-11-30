/**
 * Community Pulse & Learning Eye definitions and thresholds.
 *
 * Definitions:
 * - active_now: anonymous or signed-in session with a presence heartbeat in the last 5 minutes.
 * - visitors_today: distinct user_ids with a `page_view` event since local midnight in Asia/Kolkata.
 * - learners_today: distinct user_ids with a `read_complete`, `snippet_run`, or `quiz_submit` event since local midnight in Asia/Kolkata.
 * - mastered_24h: progress rows with `mastered_at` in the last 24 hours.
 * - learners_by_hour: 24-element array of distinct learners per hour over the last 24 hours.
 */

export const COMMUNITY_PULSE_MIN_LEARNERS = 25
export const COMMUNITY_PULSE_POLL_INTERVAL_MS = 5 * 60 * 1000
export const COMMUNITY_PULSE_ANIMATION_DURATION_MS = 600

export const EYE_ACTIVE_NOW_WINDOW_MINUTES = 5
export const EYE_TIMEZONE = 'Asia/Kolkata'
export const EYE_MASTERED_WINDOW_HOURS = 24
export const EYE_MIN_ACTIVE_NOW = 3
export const EYE_MIN_LEARNERS_TODAY = 5
export const EYE_HEARTBEAT_INTERVAL_MS = 60_000
export const EYE_IDLE_TIMEOUT_MS = 30 * 60_000
export const EYE_LIVE_POLL_INTERVAL_MS = 60_000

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

export interface CommunityLiveAvailable {
  available: true
  active_now: number
  visitors_today: number
  learners_today: number
  mastered_24h: number
  learners_by_hour: number[]
}

export interface CommunityLiveUnavailable {
  available: false
}

export type CommunityLiveResponse = CommunityLiveAvailable | CommunityLiveUnavailable

export interface EyeHeaderMetricSelection {
  kind: 'active_now' | 'learners_today' | 'none'
  value: number | null
  showLiveDot: boolean
  belowThreshold: boolean
}

/**
 * Selects which real count (if any) to display beside the Learning Eye icon:
 * 1. `active_now` if >= EYE_MIN_ACTIVE_NOW (3) — also enables the live dot.
 * 2. Else `learners_today` if >= EYE_MIN_LEARNERS_TODAY (5).
 * 3. Else no number (below threshold).
 */
export function selectEyeHeaderMetric(live: CommunityLiveResponse): EyeHeaderMetricSelection {
  if (!live.available) {
    return { kind: 'none', value: null, showLiveDot: false, belowThreshold: true }
  }
  if (live.active_now >= EYE_MIN_ACTIVE_NOW) {
    return {
      kind: 'active_now',
      value: live.active_now,
      showLiveDot: true,
      belowThreshold: false,
    }
  }
  if (live.learners_today >= EYE_MIN_LEARNERS_TODAY) {
    return {
      kind: 'learners_today',
      value: live.learners_today,
      showLiveDot: false,
      belowThreshold: false,
    }
  }
  return { kind: 'none', value: null, showLiveDot: false, belowThreshold: true }
}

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
