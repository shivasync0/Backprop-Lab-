/**
 * Pure spaced-repetition review scheduling functions.
 * No side effects, DOM, or server-only imports so logic is deterministically
 * testable in isolation and reusable across server routes and UI formatting.
 *
 * Schedule ladder: [1, 3, 7, 21] days.
 * - Pass: advances to the next interval in [1, 3, 7, 21] (capping at 21) and clears decayed flag.
 * - Fail: resets interval to 1 day and marks formula as decayed.
 * - Next review timestamp is always anchored to `now` (so long overdue gaps reschedule cleanly into the future).
 */

export const REVIEW_INTERVAL_DAYS = [1, 3, 7, 21] as const
export type ReviewIntervalDays = (typeof REVIEW_INTERVAL_DAYS)[number]

export const MS_PER_DAY = 24 * 60 * 60 * 1000

export interface ReviewScheduleInput {
  /** Current interval step in days, or 0 / null if not yet reviewed along the ladder. */
  currentIntervalDays: number | null | undefined
  /** Whether the 1-question review quiz was answered correctly. */
  passed: boolean
  /** Current evaluation timestamp. */
  now: Date | number | string
  /** Optional prior scheduled review date, used only for computing overdue gap telemetry. */
  previousNextReviewAt?: Date | number | string | null
  /** Number of reviews completed prior to this one. */
  reviewCount?: number
}

export interface ReviewScheduleOutput {
  intervalDays: ReviewIntervalDays
  decayed: boolean
  lastReviewedAt: string
  nextReviewAt: string
  overdueMsAtReview: number
  overdueDaysAtReview: number
  reviewCount: number
}

export interface DueReviewCandidate {
  formula_id: string
  next_review_at: string | null
}

/**
 * Converts a Date, epoch ms, or ISO string to finite epoch milliseconds.
 */
export function toEpochMs(value: Date | number | string): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Invalid numeric timestamp: ${value}`)
    return value
  }
  const ms = value instanceof Date ? value.getTime() : Date.parse(value)
  if (!Number.isFinite(ms)) {
    throw new Error(`Invalid date value: ${String(value)}`)
  }
  return ms
}

/**
 * Adds an integer number of 24-hour UTC days to a timestamp without local DST drift.
 */
export function addUtcDays(base: Date | number | string, days: number): Date {
  const baseMs = toEpochMs(base)
  return new Date(baseMs + days * MS_PER_DAY)
}

/**
 * Returns the next review interval in days along the [1, 3, 7, 21] ladder:
 * - On failure: always resets to 1 day.
 * - On pass:
 *   - 0 / null / undefined -> 1 day (first interval)
 *   - 1 -> 3
 *   - 3 -> 7
 *   - 7 -> 21
 *   - 21 -> 21 (max cap)
 *   - Arbitrary positive values advance to the first strictly larger step, or 21 if >= 21.
 */
export function getNextReviewIntervalDays(
  currentIntervalDays: number | null | undefined,
  passed: boolean
): ReviewIntervalDays {
  if (!passed) {
    return REVIEW_INTERVAL_DAYS[0]
  }

  if (
    currentIntervalDays == null ||
    currentIntervalDays <= 0 ||
    !Number.isFinite(currentIntervalDays)
  ) {
    return REVIEW_INTERVAL_DAYS[0]
  }

  for (const step of REVIEW_INTERVAL_DAYS) {
    if (step > currentIntervalDays) {
      return step
    }
  }

  return REVIEW_INTERVAL_DAYS[REVIEW_INTERVAL_DAYS.length - 1]
}

/**
 * Computes how many milliseconds a scheduled review is past due relative to `now`.
 * Returns 0 if `nextReviewAt` is null/missing or not yet in the past.
 */
export function computeOverdueMs(
  nextReviewAt: Date | number | string | null | undefined,
  now: Date | number | string
): number {
  if (nextReviewAt == null) return 0
  const dueMs = toEpochMs(nextReviewAt)
  const nowMs = toEpochMs(now)
  return Math.max(0, nowMs - dueMs)
}

/**
 * Computes whole overdue days (floor) relative to `now`.
 */
export function computeOverdueDays(
  nextReviewAt: Date | number | string | null | undefined,
  now: Date | number | string
): number {
  return Math.floor(computeOverdueMs(nextReviewAt, now) / MS_PER_DAY)
}

/**
 * Returns true strictly when `nextReviewAt` is in the past (`next_review_at < now`).
 */
export function isReviewDue(
  nextReviewAt: Date | number | string | null | undefined,
  now: Date | number | string
): boolean {
  if (nextReviewAt == null) return false
  return toEpochMs(nextReviewAt) < toEpochMs(now)
}

/**
 * Filters due candidates (`next_review_at < now`) and sorts them by most overdue first
 * (earliest `next_review_at` ascending, tie-broken deterministically by `formula_id`).
 */
export function filterAndOrderDueReviews<T extends DueReviewCandidate>(
  candidates: readonly T[],
  now: Date | number | string
): T[] {
  const nowMs = toEpochMs(now)
  return candidates
    .filter((item): item is T & { next_review_at: string } =>
      isReviewDue(item.next_review_at, nowMs)
    )
    .sort((a, b) => {
      const diff = toEpochMs(a.next_review_at) - toEpochMs(b.next_review_at)
      if (diff !== 0) return diff
      return a.formula_id.localeCompare(b.formula_id)
    })
}

/**
 * Computes the complete next review scheduling state for a 1-question review submission.
 * Always anchors `nextReviewAt` to `now + intervalDays` so long gaps never leave the next
 * scheduled review stuck in the past.
 */
export function scheduleNextReview(input: ReviewScheduleInput): ReviewScheduleOutput {
  const nowMs = toEpochMs(input.now)
  const intervalDays = getNextReviewIntervalDays(input.currentIntervalDays, input.passed)
  const overdueMsAtReview = computeOverdueMs(input.previousNextReviewAt, nowMs)
  const overdueDaysAtReview = Math.floor(overdueMsAtReview / MS_PER_DAY)

  return {
    intervalDays,
    decayed: !input.passed,
    lastReviewedAt: new Date(nowMs).toISOString(),
    nextReviewAt: addUtcDays(nowMs, intervalDays).toISOString(),
    overdueMsAtReview,
    overdueDaysAtReview,
    reviewCount: (input.reviewCount ?? 0) + 1,
  }
}

/**
 * Draws a single question index `0 .. questionCount - 1` from a formula's quiz questions.
 */
export function drawReviewQuestionIndex(
  questionCount: number,
  rng: () => number = Math.random
): number {
  if (!Number.isInteger(questionCount) || questionCount <= 0) {
    throw new Error(`Invalid questionCount: ${questionCount}`)
  }
  const raw = rng()
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0
  return Math.floor(clamped * questionCount)
}
