/**
 * Pure daily streak and streak-freeze scheduling logic.
 *
 * Rules:
 * - Local calendar date is computed using the user's IANA timezone (`profiles.timezone`, default `Asia/Kolkata`).
 * - Same local date as `last_active_date`: no change to current streak.
 * - Next local date (`diff === 1`): increment `current` by 1.
 * - Missed exactly one day (`diff === 2`) with `freezes_available > 0`: consume 1 freeze and continue (`current + 1`).
 * - Otherwise (`last_active_date` null, `diff >= 3`, or `diff === 2` with `0` freezes): reset `current` to 1.
 * - Refills 1 freeze per 7 calendar days elapsed since `freeze_refilled_on`, capped at 1 (`MAX_FREEZES = 1`).
 */

import { DEFAULT_USER_TIMEZONE, formatDateInTimezone } from '@/lib/dashboard'
import { MS_PER_DAY } from '@/lib/review-scheduler'

export const FREEZE_REFILL_DAYS = 7
export const MAX_FREEZES = 1

export type QualifyingEventKind = 'read_complete' | 'snippet_run' | 'quiz_pass' | 'review_pass'

export type StreakOutcome = 'initialized' | 'same-day' | 'incremented' | 'freeze-used' | 'reset'

export interface StreakStateInput {
  current: number
  longest: number
  lastActiveDate: string | null
  freezesAvailable: number
  freezeRefilledOn: string | null
}

export interface StreakUpdateResult {
  current: number
  longest: number
  lastActiveDate: string
  freezesAvailable: number
  freezeRefilledOn: string | null
  outcome: StreakOutcome
  freezeRefilled: boolean
  freezeConsumed: boolean
}

/**
 * Parses `YYYY-MM-DD` and returns exact signed integer calendar day delta `toYmd - fromYmd`.
 */
export function calendarDaysBetween(fromYmd: string, toYmd: string): number {
  const fromMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromYmd)
  const toMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toYmd)
  if (!fromMatch || !toMatch) {
    throw new Error(`Invalid YYYY-MM-DD date(s): ${fromYmd}, ${toYmd}`)
  }

  const fromMs = Date.UTC(Number(fromMatch[1]), Number(fromMatch[2]) - 1, Number(fromMatch[3]))
  const toMs = Date.UTC(Number(toMatch[1]), Number(toMatch[2]) - 1, Number(toMatch[3]))
  return Math.round((toMs - fromMs) / MS_PER_DAY)
}

/**
 * Evaluates whether a spent freeze has completed its 7-day cooldown and refills up to `MAX_FREEZES = 1`.
 */
export function applyFreezeRefill(
  freezesAvailable: number,
  freezeRefilledOn: string | null,
  todayLocalYmd: string
): { freezesAvailable: number; freezeRefilledOn: string | null; refilled: boolean } {
  const clamped = Math.min(MAX_FREEZES, Math.max(0, freezesAvailable))
  if (clamped >= MAX_FREEZES) {
    return {
      freezesAvailable: MAX_FREEZES,
      freezeRefilledOn,
      refilled: false,
    }
  }

  if (
    freezeRefilledOn !== null &&
    calendarDaysBetween(freezeRefilledOn, todayLocalYmd) >= FREEZE_REFILL_DAYS
  ) {
    return {
      freezesAvailable: MAX_FREEZES,
      freezeRefilledOn: todayLocalYmd,
      refilled: true,
    }
  }

  return {
    freezesAvailable: 0,
    freezeRefilledOn,
    refilled: false,
  }
}

/**
 * Computes the updated streak row for a qualifying event occurring at `now` in `timeZone`.
 */
export function computeUpdatedStreak(
  prev: StreakStateInput | null | undefined,
  now: Date | number | string,
  timeZone: string = DEFAULT_USER_TIMEZONE
): StreakUpdateResult {
  const todayLocal = formatDateInTimezone(now, timeZone)

  const state: StreakStateInput = prev ?? {
    current: 0,
    longest: 0,
    lastActiveDate: null,
    freezesAvailable: MAX_FREEZES,
    freezeRefilledOn: null,
  }

  const refill = applyFreezeRefill(state.freezesAvailable, state.freezeRefilledOn, todayLocal)
  let freezesAvailable = refill.freezesAvailable
  let freezeRefilledOn = refill.freezeRefilledOn

  // First qualifying activity ever
  if (state.lastActiveDate === null) {
    const current = 1
    return {
      current,
      longest: Math.max(state.longest, current),
      lastActiveDate: todayLocal,
      freezesAvailable,
      freezeRefilledOn: freezeRefilledOn ?? todayLocal,
      outcome: 'initialized',
      freezeRefilled: refill.refilled,
      freezeConsumed: false,
    }
  }

  const dayDiff = calendarDaysBetween(state.lastActiveDate, todayLocal)

  // Same local calendar date (or earlier local date from west-bound travel): no streak change
  if (dayDiff <= 0) {
    return {
      current: state.current,
      longest: Math.max(state.longest, state.current),
      lastActiveDate: state.lastActiveDate,
      freezesAvailable,
      freezeRefilledOn,
      outcome: 'same-day',
      freezeRefilled: refill.refilled,
      freezeConsumed: false,
    }
  }

  // Consecutive next local day: increment streak
  if (dayDiff === 1) {
    const current = state.current + 1
    return {
      current,
      longest: Math.max(state.longest, current),
      lastActiveDate: todayLocal,
      freezesAvailable,
      freezeRefilledOn,
      outcome: 'incremented',
      freezeRefilled: refill.refilled,
      freezeConsumed: false,
    }
  }

  // Missed exactly one day (`dayDiff === 2`) with a freeze available: consume freeze & continue
  if (dayDiff === 2 && freezesAvailable > 0) {
    freezesAvailable = Math.max(0, freezesAvailable - 1)
    freezeRefilledOn = todayLocal
    const current = state.current + 1
    return {
      current,
      longest: Math.max(state.longest, current),
      lastActiveDate: todayLocal,
      freezesAvailable,
      freezeRefilledOn,
      outcome: 'freeze-used',
      freezeRefilled: refill.refilled,
      freezeConsumed: true,
    }
  }

  // Missed 2+ days or missed 1 day with 0 freezes remaining: reset streak to 1
  const current = 1
  return {
    current,
    longest: Math.max(state.longest, current),
    lastActiveDate: todayLocal,
    freezesAvailable,
    freezeRefilledOn,
    outcome: 'reset',
    freezeRefilled: refill.refilled,
    freezeConsumed: false,
  }
}
