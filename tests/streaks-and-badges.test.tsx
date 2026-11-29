/**
 * Extensive Vitest tests for:
 * - Streak local calendar date calculation across timezone boundaries
 * - Same-day idempotency, next-day increment, 1-missed-day freeze consume & continue, >=2 day reset
 * - Freeze 7-day refill up to cap of 1
 * - All required badges (first-read, first-run, first-mastery FIRST BLOOD, section-complete per section,
 *   ten-mastered, seven-day-streak, thirty-day-streak NO DAYS OFF)
 * - Idempotent badge awarding and sticker toast rendering
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ALL_BADGES,
  BADGES_BY_ID,
  evaluateEligibleBadges,
  getSectionCompleteBadgeId,
  notifyBadgesEarned,
} from '@/lib/badges'
import { SECTIONS_INDEX } from '@/lib/generated/sections'
import {
  FREEZE_REFILL_DAYS,
  MAX_FREEZES,
  applyFreezeRefill,
  calendarDaysBetween,
  computeUpdatedStreak,
  type StreakStateInput,
} from '@/lib/streaks'
import { BadgeToastHost } from '@/components/layout'
import type { Database } from '@/types'

vi.mock('server-only', () => ({}))

import { recordQualifyingActivity } from '@/lib/server/gamification-service'
import { processEventsBatch } from '@/lib/server/events-service'
import { processQuizSubmission } from '@/lib/server/quiz-service'

afterEach(() => {
  cleanup()
})

// ── Streak Calendar & Freeze Pure Logic Tests ─────────────────────────────────

describe('Streak pure calendar date logic & freeze rules', () => {
  it('computes exact calendar day deltas across month, leap-year, and year boundaries', () => {
    expect(calendarDaysBetween('2026-11-29', '2026-11-29')).toBe(0)
    expect(calendarDaysBetween('2026-11-29', '2026-11-30')).toBe(1)
    expect(calendarDaysBetween('2026-11-30', '2026-12-01')).toBe(1)
    expect(calendarDaysBetween('2024-02-28', '2024-03-01')).toBe(2) // leap year includes Feb 29
    expect(calendarDaysBetween('2025-02-28', '2025-03-01')).toBe(1) // non-leap year
    expect(calendarDaysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })

  it('initializes streak cleanly at 1 on first qualifying event', () => {
    const res = computeUpdatedStreak(null, '2026-11-29T10:00:00Z', 'Asia/Kolkata')
    expect(res).toEqual({
      current: 1,
      longest: 1,
      lastActiveDate: '2026-11-29',
      freezesAvailable: MAX_FREEZES,
      freezeRefilledOn: '2026-11-29',
      outcome: 'initialized',
      freezeRefilled: false,
      freezeConsumed: false,
    })
  })

  it('makes NO change on the same local date and increments on the next local date across timezone boundaries', () => {
    // Both timestamps are 2026-11-28 UTC, but cross midnight in Asia/Kolkata (+05:30)!
    // 18:00 UTC -> 23:30 IST on 2026-11-28
    // 19:00 UTC -> 00:30 IST on 2026-11-29
    const istFirst = '2026-11-28T18:00:00Z'
    const istNextLocalDay = '2026-11-28T19:00:00Z'

    const start = computeUpdatedStreak(null, istFirst, 'Asia/Kolkata')
    expect(start.lastActiveDate).toBe('2026-11-28')
    expect(start.current).toBe(1)

    // Same local IST day (20:00 IST on Nov 28 = 14:30 UTC, vs 23:30 IST on Nov 28 = 18:00 UTC) -> no change
    const sameLocal = computeUpdatedStreak(
      {
        current: 5,
        longest: 8,
        lastActiveDate: '2026-11-28',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-20',
      },
      istFirst,
      'Asia/Kolkata'
    )
    expect(sameLocal.outcome).toBe('same-day')
    expect(sameLocal.current).toBe(5)
    expect(sameLocal.longest).toBe(8)

    // 1 hour later in UTC (19:00 UTC = 00:30 IST Nov 29) IS next day in Asia/Kolkata -> increment!
    const nextLocal = computeUpdatedStreak(
      {
        current: 5,
        longest: 5,
        lastActiveDate: '2026-11-28',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-20',
      },
      istNextLocalDay,
      'Asia/Kolkata'
    )
    expect(nextLocal.outcome).toBe('incremented')
    expect(nextLocal.current).toBe(6)
    expect(nextLocal.longest).toBe(6)
    expect(nextLocal.lastActiveDate).toBe('2026-11-29')

    // Meanwhile for America/New_York (-05:00), 19:00 UTC is 14:00 EST on Nov 28 -> STILL same day!
    const nySameDay = computeUpdatedStreak(
      {
        current: 5,
        longest: 5,
        lastActiveDate: '2026-11-28',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-20',
      },
      istNextLocalDay,
      'America/New_York'
    )
    expect(nySameDay.outcome).toBe('same-day')
    expect(nySameDay.current).toBe(5)
    expect(nySameDay.lastActiveDate).toBe('2026-11-28')
  })

  it('handles west-bound travel / negative day delta without breaking or resetting streak', () => {
    const westTravel = computeUpdatedStreak(
      {
        current: 12,
        longest: 15,
        lastActiveDate: '2026-11-29',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-10',
      },
      '2026-11-29T04:00:00Z', // still 2026-11-28 18:00 in Pacific/Honolulu (-10:00)
      'Pacific/Honolulu'
    )
    expect(westTravel.outcome).toBe('same-day')
    expect(westTravel.current).toBe(12)
    expect(westTravel.lastActiveDate).toBe('2026-11-29')
  })

  it('consumes a freeze and continues when missing exactly 1 day with freezes_available > 0', () => {
    // Active Nov 10 -> missed Nov 11 -> active Nov 12 (dayDiff = 2)
    const prev: StreakStateInput = {
      current: 10,
      longest: 10,
      lastActiveDate: '2026-11-10',
      freezesAvailable: 1,
      freezeRefilledOn: '2026-11-01',
    }

    const res = computeUpdatedStreak(prev, '2026-11-12T10:00:00Z', 'UTC')
    expect(res.outcome).toBe('freeze-used')
    expect(res.freezeConsumed).toBe(true)
    expect(res.freezesAvailable).toBe(0)
    expect(res.freezeRefilledOn).toBe('2026-11-12') // cooldown resets to consumption day
    expect(res.current).toBe(11)
    expect(res.longest).toBe(11)
    expect(res.lastActiveDate).toBe('2026-11-12')
  })

  it('resets streak to 1 if 1 day is missed with 0 freezes, or if 2+ days are missed even with a freeze', () => {
    // Missed 1 day with 0 freezes (refill only 3 days old < 7)
    const zeroFreezeMiss = computeUpdatedStreak(
      {
        current: 14,
        longest: 14,
        lastActiveDate: '2026-11-10',
        freezesAvailable: 0,
        freezeRefilledOn: '2026-11-09',
      },
      '2026-11-12T10:00:00Z',
      'UTC'
    )
    expect(zeroFreezeMiss.outcome).toBe('reset')
    expect(zeroFreezeMiss.current).toBe(1)
    expect(zeroFreezeMiss.longest).toBe(14)
    expect(zeroFreezeMiss.freezesAvailable).toBe(0)

    // Missed 2 days (Nov 10 -> active Nov 13, dayDiff = 3) WITH freeze available:
    // Freeze ONLY saves missing *exactly one day*, so >= 2 missed days still resets to 1 and keeps freeze intact!
    const multiDayMiss = computeUpdatedStreak(
      {
        current: 14,
        longest: 20,
        lastActiveDate: '2026-11-10',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-01',
      },
      '2026-11-13T10:00:00Z',
      'UTC'
    )
    expect(multiDayMiss.outcome).toBe('reset')
    expect(multiDayMiss.current).toBe(1)
    expect(multiDayMiss.longest).toBe(20)
    expect(multiDayMiss.freezesAvailable).toBe(1)
    expect(multiDayMiss.freezeConsumed).toBe(false)
  })

  it('refills one freeze after 7 days elapsed up to a strict cap of 1', () => {
    expect(FREEZE_REFILL_DAYS).toBe(7)
    expect(MAX_FREEZES).toBe(1)

    // 6 days elapsed -> not refilled yet
    expect(applyFreezeRefill(0, '2026-11-01', '2026-11-07')).toEqual({
      freezesAvailable: 0,
      freezeRefilledOn: '2026-11-01',
      refilled: false,
    })

    // Exact 7 days elapsed -> refills to 1
    expect(applyFreezeRefill(0, '2026-11-01', '2026-11-08')).toEqual({
      freezesAvailable: 1,
      freezeRefilledOn: '2026-11-08',
      refilled: true,
    })

    // Already at 1 after 30 days -> capped at 1, never goes to 2+
    expect(applyFreezeRefill(1, '2026-10-01', '2026-11-08')).toEqual({
      freezesAvailable: 1,
      freezeRefilledOn: '2026-10-01',
      refilled: false,
    })

    // Full integration scenario: consume on Nov 10 -> still 0 on Nov 16 -> refills on Nov 17
    const dayconsumed = computeUpdatedStreak(
      {
        current: 5,
        longest: 5,
        lastActiveDate: '2026-11-08',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-01',
      },
      '2026-11-10T10:00:00Z',
      'UTC'
    )
    expect(dayconsumed.freezesAvailable).toBe(0)
    expect(dayconsumed.freezeRefilledOn).toBe('2026-11-10')

    const day16 = computeUpdatedStreak(dayconsumed, '2026-11-16T10:00:00Z', 'UTC')
    expect(day16.freezesAvailable).toBe(0)
    expect(day16.freezeRefilled).toBe(false)

    // After 7 days on Nov 17 (same-day or active), refill kicks in cleanly
    const day17 = computeUpdatedStreak(
      {
        ...dayconsumed,
        lastActiveDate: '2026-11-16',
        current: 11,
        longest: 11,
      },
      '2026-11-17T10:00:00Z',
      'UTC'
    )
    expect(day17.freezesAvailable).toBe(1)
    expect(day17.freezeRefilled).toBe(true)
    expect(day17.freezeRefilledOn).toBe('2026-11-17')
  })

  it('handles DST transitions (23h spring-forward and 25h fall-back), UTC+13 rollover, and invalid timezone fallback', () => {
    // America/New_York Spring Forward on 2026-03-08 (23-hour day) & Fall Back on 2026-11-01 (25-hour day)
    const beforeSpring = computeUpdatedStreak(
      {
        current: 2,
        longest: 2,
        lastActiveDate: '2026-03-07',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-03-01',
      },
      '2026-03-09T03:30:00Z', // 23:30 EDT on 2026-03-08 -> next local day (+1)
      'America/New_York'
    )
    expect(beforeSpring.lastActiveDate).toBe('2026-03-08')
    expect(beforeSpring.outcome).toBe('incremented')
    expect(beforeSpring.current).toBe(3)

    const fallBack = computeUpdatedStreak(
      beforeSpring,
      '2026-11-01T05:30:00Z', // 01:30 EDT on 2026-11-01 -> missed months -> reset
      'America/New_York'
    )
    const fallBackLateSameDay = computeUpdatedStreak(
      fallBack,
      '2026-11-02T04:30:00Z', // 23:30 EST on 2026-11-01 -> STILL 2026-11-01 in NY despite 23h UTC difference!
      'America/New_York'
    )
    expect(fallBackLateSameDay.lastActiveDate).toBe('2026-11-01')
    expect(fallBackLateSameDay.outcome).toBe('same-day')

    // Pacific/Auckland (+13:00 DST): 2026-11-29T10:30:00Z is already 2026-11-29 23:30; 11:30Z is 2026-11-30 00:30
    const aucklandNext = computeUpdatedStreak(
      {
        current: 4,
        longest: 4,
        lastActiveDate: '2026-11-29',
        freezesAvailable: 1,
        freezeRefilledOn: '2026-11-01',
      },
      '2026-11-29T11:30:00Z',
      'Pacific/Auckland'
    )
    expect(aucklandNext.lastActiveDate).toBe('2026-11-30')
    expect(aucklandNext.outcome).toBe('incremented')

    // Invalid timezone falls back safely to default Asia/Kolkata (+05:30)
    const invalidTz = computeUpdatedStreak(null, '2026-11-28T19:00:00Z', 'Mars/Olympus_Mons')
    expect(invalidTz.lastActiveDate).toBe('2026-11-29')
  })
})

// ── Badge Definitions & Evaluator Tests ──────────────────────────────────────

describe('Badge definitions, blunt names & evaluation logic', () => {
  it('defines all required badges including FIRST BLOOD, NO DAYS OFF, and per-section badges', () => {
    expect(BADGES_BY_ID['first-read']).toBeTruthy()
    expect(BADGES_BY_ID['first-run']).toBeTruthy()
    expect(BADGES_BY_ID['first-mastery']?.name).toBe('FIRST BLOOD')
    expect(BADGES_BY_ID['ten-mastered']).toBeTruthy()
    expect(BADGES_BY_ID['seven-day-streak']).toBeTruthy()
    expect(BADGES_BY_ID['thirty-day-streak']?.name).toBe('NO DAYS OFF')

    // All 20 sections have their own section-complete badge
    for (const section of SECTIONS_INDEX) {
      const badgeId = getSectionCompleteBadgeId(section.id)
      expect(BADGES_BY_ID[badgeId]).toBeTruthy()
    }
    expect(ALL_BADGES.length).toBe(6 + SECTIONS_INDEX.length)
  })

  it('unlocks each badge strictly on its criteria and never false-awards empty sections', () => {
    // 1. read_complete -> first-read only
    const readBadges = evaluateEligibleBadges({
      eventKind: 'read_complete',
      progressRows: [{ formula_id: 'cross-entropy', status: 'read' }],
      hasSnippetRunEvent: false,
      streak: { current: 1, longest: 1 },
    }).map((b) => b.id)
    expect(readBadges).toEqual(['first-read'])

    // 2. snippet_run -> first-run (and first-read only if a formula was read)
    const runBadges = evaluateEligibleBadges({
      eventKind: 'snippet_run',
      progressRows: [{ formula_id: 'cross-entropy', status: 'practiced' }],
      hasSnippetRunEvent: true,
      streak: { current: 1, longest: 1 },
    }).map((b) => b.id)
    expect(runBadges).toContain('first-run')
    expect(runBadges).not.toContain('first-mastery')

    // 3. Mastering every formula in section 02 (cross-entropy + softmax) earns FIRST BLOOD + section-complete-probability-and-entropy
    //    AND does NOT award section-complete for empty unauthored sections!
    const masteryBadges = evaluateEligibleBadges({
      eventKind: 'quiz_pass',
      progressRows: [
        { formula_id: 'cross-entropy', status: 'mastered', first_read_at: '2026-11-29T00:00:00Z' },
        { formula_id: 'softmax', status: 'mastered', first_read_at: '2026-11-29T00:05:00Z' },
      ],
      hasSnippetRunEvent: true,
      streak: { current: 7, longest: 7 },
    }).map((b) => b.id)

    expect(masteryBadges).toContain('first-read')
    expect(masteryBadges).toContain('first-run')
    expect(masteryBadges).toContain('first-mastery')
    expect(masteryBadges).toContain('section-complete-probability-and-entropy')
    expect(masteryBadges).toContain('seven-day-streak')
    expect(masteryBadges).not.toContain('section-complete-tensors-and-norms') // 0 formulas
    expect(masteryBadges).not.toContain('ten-mastered')
    expect(masteryBadges).not.toContain('thirty-day-streak')

    // 4. 10 mastered + 30-day streak -> ten-mastered + NO DAYS OFF
    const tenMastered = Array.from({ length: 10 }, (_, i) => ({
      formula_id: `f-${i}`,
      status: 'mastered' as const,
      first_read_at: '2026-11-01T00:00:00Z',
    }))
    const eliteBadges = evaluateEligibleBadges({
      eventKind: 'quiz_pass',
      progressRows: tenMastered,
      hasSnippetRunEvent: false,
      streak: { current: 30, longest: 30 },
    }).map((b) => b.id)
    expect(eliteBadges).toContain('ten-mastered')
    expect(eliteBadges).toContain('thirty-day-streak')
  })
})

// ── Idempotent Server Award Engine & Sticker Toast Host ───────────────────────

describe('recordQualifyingActivity server persistence & BadgeToastHost', () => {
  it('writes timezone-computed streak and awards badges idempotently (no duplicate awards on repeat calls)', async () => {
    const awardedSet = new Set<string>()
    let storedStreak: Record<string, unknown> | null = null

    const mockAdmin = {
      from: (table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { timezone: 'Asia/Kolkata' }, error: null }),
              }),
            }),
          }
        }
        if (table === 'streaks') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: storedStreak, error: null }),
              }),
            }),
            upsert: async (row: Record<string, unknown>) => {
              storedStreak = row
              return { error: null }
            },
          }
        }
        if (table === 'progress') {
          return {
            select: () => ({
              eq: async () => ({
                data: [
                  {
                    formula_id: 'cross-entropy',
                    status: 'mastered',
                    first_read_at: '2026-11-28T10:00:00Z',
                  },
                  {
                    formula_id: 'softmax',
                    status: 'mastered',
                    first_read_at: '2026-11-28T10:15:00Z',
                  },
                ],
                error: null,
              }),
            }),
          }
        }
        if (table === 'events') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  limit: async () => ({ data: [], error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'badges') {
          return { upsert: async () => ({ error: null }) }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({
              eq: async () => ({
                data: Array.from(awardedSet).map((id) => ({ badge_id: id })),
                error: null,
              }),
            }),
            upsert: (rows: Array<{ badge_id: string; awarded_at: string }>) => ({
              select: async () => {
                const inserted: Array<{ badge_id: string; awarded_at: string }> = []
                for (const r of rows) {
                  if (!awardedSet.has(r.badge_id)) {
                    awardedSet.add(r.badge_id)
                    inserted.push({ badge_id: r.badge_id, awarded_at: r.awarded_at })
                  }
                }
                return { data: inserted, error: null }
              },
            }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    // Call 1 at 19:00 UTC Nov 28 (= Nov 29 00:30 IST): awards FIRST BLOOD + first-read + sec 02
    const firstCall = await recordQualifyingActivity(mockAdmin, 'user-1', 'quiz_pass', {
      now: new Date('2026-11-28T19:00:00Z'),
    })
    expect(firstCall.streak.current).toBe(1)
    expect(firstCall.streak.lastActiveDate).toBe('2026-11-29')
    expect(firstCall.awardedBadges.map((b) => b.name)).toContain('FIRST BLOOD')
    expect(firstCall.awardedBadges.map((b) => b.id)).toContain(
      'section-complete-probability-and-entropy'
    )

    // Call 2 same local IST day: streak stays 1, NO duplicate badges awarded!
    const secondCall = await recordQualifyingActivity(mockAdmin, 'user-1', 'quiz_pass', {
      now: new Date('2026-11-29T10:00:00Z'),
    })
    expect(secondCall.streak.current).toBe(1)
    expect(secondCall.streak.outcome).toBe('same-day')
    expect(secondCall.awardedBadges).toEqual([])
  })

  it('renders slanted sticker-style Toast when badges are earned and queues/dismisses cleanly', () => {
    render(<BadgeToastHost />)
    expect(screen.queryByTestId('badge-sticker-toast')).toBeNull()

    act(() => {
      notifyBadgesEarned([
        {
          id: 'first-mastery',
          name: 'FIRST BLOOD',
          description: 'Passed your first server-graded mastery check.',
          awardedAt: '2026-11-29T10:00:00Z',
        },
        {
          id: 'thirty-day-streak',
          name: 'NO DAYS OFF',
          description: 'Held an unbroken study streak for 30 days.',
          awardedAt: '2026-11-29T10:00:00Z',
        },
      ])
    })

    const toastHost = screen.getByTestId('badge-sticker-toast')
    expect(toastHost.textContent).toContain('BADGE EARNED // FIRST BLOOD')
    const statusEl = screen.getByRole('status')
    expect(statusEl.className).toContain('-rotate-2')

    // Dismissing shows the next queued badge sticker
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(screen.getByTestId('badge-sticker-toast').textContent).toContain(
      'BADGE EARNED // NO DAYS OFF'
    )

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(screen.queryByTestId('badge-sticker-toast')).toBeNull()
  })

  it('invokes streak & badge server updater only on qualifying events (read_complete, snippet_run, passed quiz)', async () => {
    const recordedKinds: string[] = []
    const recordActivity = vi.fn(
      async (_admin: SupabaseClient<Database>, _userId: string, kind: string) => {
        recordedKinds.push(kind)
        return {
          streak: {
            current: 1,
            longest: 1,
            lastActiveDate: '2026-11-29',
            freezesAvailable: 1,
            freezeRefilledOn: '2026-11-29',
            outcome: 'initialized' as const,
            freezeRefilled: false,
            freezeConsumed: false,
          },
          awardedBadges: [],
        }
      }
    )

    const eventsAdmin = {
      from: (table: string) => {
        if (table === 'events') {
          return { upsert: async () => ({ error: null }) }
        }
        if (table === 'progress') {
          return {
            upsert: () => ({
              select: async () => ({ data: [{ formula_id: 'cross-entropy' }], error: null }),
            }),
            update: () => {
              const chain = {
                eq: () => chain,
                in: () => chain,
                select: async () => ({ data: [], error: null }),
              }
              return chain
            },
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    // Non-qualifying events -> recordActivity NOT called
    await processEventsBatch(
      {
        events: [
          {
            client_event_id: '11111111-1111-4111-8111-111111111111',
            type: 'page_view',
            formula_id: 'cross-entropy',
          },
          {
            client_event_id: '22222222-2222-4222-8222-222222222222',
            type: 'snippet_edit',
            formula_id: 'cross-entropy',
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-q' }),
        getAdminClient: () => eventsAdmin,
        recordActivity,
      }
    )
    expect(recordActivity).not.toHaveBeenCalled()

    // Qualifying read_complete & snippet_run -> recordActivity called for both
    await processEventsBatch(
      {
        events: [
          {
            client_event_id: '33333333-3333-4333-8333-333333333333',
            type: 'read_complete',
            formula_id: 'cross-entropy',
          },
          {
            client_event_id: '44444444-4444-4444-8444-444444444444',
            type: 'snippet_run',
            formula_id: 'cross-entropy',
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-q' }),
        getAdminClient: () => eventsAdmin,
        recordActivity,
      }
    )
    expect(recordedKinds).toEqual(['read_complete', 'snippet_run'])

    // Quiz fail (< 2/3) does NOT call recordActivity; quiz pass (>= 2/3) DOES call recordActivity('quiz_pass')
    const quizAdmin = {
      from: (table: string) => {
        if (table === 'quiz_attempts') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  gte: async () => ({ count: 0, error: null }),
                }),
              }),
            }),
            insert: async () => ({ error: null }),
          }
        }
        if (table === 'progress') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: null, error: null }),
                }),
              }),
            }),
            upsert: async () => ({ error: null }),
          }
        }
        throw new Error(`Unexpected quiz table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    const failQuiz = await processQuizSubmission(
      {
        formulaId: 'cross-entropy',
        answers: [
          { type: 'mcq', selectedIndex: 3 },
          { type: 'mcq', selectedIndex: 0 },
          { type: 'numeric', value: 99 },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-q' }),
        getAdminClient: () => quizAdmin,
        recordActivity,
      }
    )
    expect(failQuiz.status).toBe(200)
    expect(recordedKinds).toEqual(['read_complete', 'snippet_run'])

    const passQuiz = await processQuizSubmission(
      {
        formulaId: 'cross-entropy',
        answers: [
          { type: 'mcq', selectedIndex: 0 },
          { type: 'mcq', selectedIndex: 2 },
          { type: 'numeric', value: 2 },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-q' }),
        getAdminClient: () => quizAdmin,
        recordActivity,
      }
    )
    expect(passQuiz.status).toBe(200)
    expect(recordedKinds).toEqual(['read_complete', 'snippet_run', 'quiz_pass'])
  })
})
