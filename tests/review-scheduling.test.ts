/**
 * Vitest unit tests for pure review scheduling (`src/lib/review-scheduler.ts`)
 * and server-side review APIs (`src/lib/server/reviews-service.ts`).
 *
 * Covers:
 * - Successful review progression along [1, 3, 7, 21] days + cap at 21
 * - Failure reset to 1 day + decayed marking + recovery
 * - Long overdue gaps (45d, 120d, 365d, leap years, UTC exact boundaries)
 * - 1-question selection from the formula's 3 questions + zero answer leakage
 * - GET /api/reviews/due ordering by most overdue
 * - POST /api/reviews/submit server-side grading & DB persistence
 */

import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { McqQuizQuestion, NumericQuizQuestion } from '@/lib/content-schema'
import type { FormulaIndexEntry } from '@/lib/content-validator'
import {
  REVIEW_INTERVAL_DAYS,
  addUtcDays,
  computeOverdueDays,
  computeOverdueMs,
  drawReviewQuestionIndex,
  filterAndOrderDueReviews,
  getNextReviewIntervalDays,
  isReviewDue,
  scheduleNextReview,
} from '@/lib/review-scheduler'
import type { Database } from '@/types'

vi.mock('server-only', () => ({}))

import { getDueReviewsForUser, processReviewSubmission } from '@/lib/server/reviews-service'

// ── Test Formula Fixtures ─────────────────────────────────────────────────────

const MCQ_A: McqQuizQuestion = {
  type: 'mcq',
  prompt: 'Q1 prompt?',
  options: ['A', 'B', 'C', 'D'],
  correctIndex: 2,
  explanation: 'C is index 2.',
}

const MCQ_B: McqQuizQuestion = {
  type: 'mcq',
  prompt: 'Q2 prompt?',
  options: ['W', 'X', 'Y', 'Z'],
  correctIndex: 0,
  explanation: 'W is index 0.',
}

const NUMERIC_C: NumericQuizQuestion = {
  type: 'numeric',
  prompt: 'Q3 numeric prompt?',
  answer: 8,
  tolerance: 0.001,
  explanation: 'Exact target is 8.',
}

const FORMULA_MAP: Record<string, FormulaIndexEntry> = {
  'cross-entropy': {
    id: 'cross-entropy',
    title: 'Cross-Entropy Loss',
    section: 'probability-and-entropy',
    order: 1,
    prerequisites: [],
    difficulty: 1,
    estMinutes: 8,
    sources: [{ title: 'Shannon', url: 'https://example.com' }],
    quiz: [MCQ_A, MCQ_B, NUMERIC_C],
    filePath: 'content/formulas/cross-entropy.mdx',
    sectionNumber: 2,
    sectionTitle: 'Probability & Entropy',
  },
  'scaled-dot-product-attention': {
    id: 'scaled-dot-product-attention',
    title: 'Scaled Dot-Product Attention',
    section: 'attention-mechanisms',
    order: 1,
    prerequisites: ['cross-entropy'],
    difficulty: 2,
    estMinutes: 12,
    sources: [{ title: 'Vaswani', url: 'https://example.com' }],
    quiz: [MCQ_A, MCQ_B, NUMERIC_C],
    filePath: 'content/formulas/scaled-dot-product-attention.mdx',
    sectionNumber: 6,
    sectionTitle: 'Attention Mechanisms',
  },
}

// ── Pure Scheduler Unit Tests ─────────────────────────────────────────────────

describe('Review scheduling pure functions', () => {
  it('advances intervals through 1, 3, 7, and 21 days on consecutive passes and caps at 21', () => {
    expect(REVIEW_INTERVAL_DAYS).toEqual([1, 3, 7, 21])

    expect(getNextReviewIntervalDays(null, true)).toBe(1)
    expect(getNextReviewIntervalDays(0, true)).toBe(1)
    expect(getNextReviewIntervalDays(1, true)).toBe(3)
    expect(getNextReviewIntervalDays(3, true)).toBe(7)
    expect(getNextReviewIntervalDays(7, true)).toBe(21)
    expect(getNextReviewIntervalDays(21, true)).toBe(21)
  })

  it('schedules successive passes cleanly across timestamps starting from mastery/1-day review', () => {
    const t0 = new Date('2026-11-01T12:00:00.000Z')

    const pass1 = scheduleNextReview({
      currentIntervalDays: 0,
      passed: true,
      now: t0,
      reviewCount: 0,
    })
    expect(pass1).toEqual({
      intervalDays: 1,
      decayed: false,
      lastReviewedAt: '2026-11-01T12:00:00.000Z',
      nextReviewAt: '2026-11-02T12:00:00.000Z',
      overdueMsAtReview: 0,
      overdueDaysAtReview: 0,
      reviewCount: 1,
    })

    const pass2 = scheduleNextReview({
      currentIntervalDays: pass1.intervalDays,
      passed: true,
      now: pass1.nextReviewAt,
      previousNextReviewAt: pass1.nextReviewAt,
      reviewCount: pass1.reviewCount,
    })
    expect(pass2.intervalDays).toBe(3)
    expect(pass2.nextReviewAt).toBe('2026-11-05T12:00:00.000Z')
    expect(pass2.decayed).toBe(false)

    const pass3 = scheduleNextReview({
      currentIntervalDays: pass2.intervalDays,
      passed: true,
      now: pass2.nextReviewAt,
      previousNextReviewAt: pass2.nextReviewAt,
      reviewCount: pass2.reviewCount,
    })
    expect(pass3.intervalDays).toBe(7)
    expect(pass3.nextReviewAt).toBe('2026-11-12T12:00:00.000Z')

    const pass4 = scheduleNextReview({
      currentIntervalDays: pass3.intervalDays,
      passed: true,
      now: pass3.nextReviewAt,
      previousNextReviewAt: pass3.nextReviewAt,
      reviewCount: pass3.reviewCount,
    })
    expect(pass4.intervalDays).toBe(21)
    expect(pass4.nextReviewAt).toBe('2026-12-03T12:00:00.000Z')

    const pass5 = scheduleNextReview({
      currentIntervalDays: pass4.intervalDays,
      passed: true,
      now: pass4.nextReviewAt,
      previousNextReviewAt: pass4.nextReviewAt,
      reviewCount: pass4.reviewCount,
    })
    expect(pass5.intervalDays).toBe(21)
    expect(pass5.nextReviewAt).toBe('2026-12-24T12:00:00.000Z')
  })

  it('resets interval to 1 day and marks formula as decayed on fail from any stage, then recovers on pass', () => {
    for (const stage of [1, 3, 7, 21] as const) {
      const failed = scheduleNextReview({
        currentIntervalDays: stage,
        passed: false,
        now: '2026-11-10T09:00:00.000Z',
        previousNextReviewAt: '2026-11-09T09:00:00.000Z',
        reviewCount: 4,
      })

      expect(failed.intervalDays).toBe(1)
      expect(failed.decayed).toBe(true)
      expect(failed.nextReviewAt).toBe('2026-11-11T09:00:00.000Z')
      expect(failed.reviewCount).toBe(5)
    }

    // Passing after recovery clears decayed flag and moves from 1 -> 3 days
    const recovered = scheduleNextReview({
      currentIntervalDays: 1,
      passed: true,
      now: '2026-11-11T09:00:00.000Z',
      previousNextReviewAt: '2026-11-11T09:00:00.000Z',
      reviewCount: 5,
    })
    expect(recovered.intervalDays).toBe(3)
    expect(recovered.decayed).toBe(false)
    expect(recovered.nextReviewAt).toBe('2026-11-14T09:00:00.000Z')
  })

  it('handles long overdue gaps cleanly (anchors next_review_at to now, computes exact UTC days & leap years)', () => {
    // 120-day gap: formula was due July 1, user reviews Oct 29
    const dueTs = '2026-07-01T10:00:00.000Z'
    const longGapNow = '2026-10-29T10:00:00.000Z'

    expect(computeOverdueDays(dueTs, longGapNow)).toBe(120)

    const passAfterGap = scheduleNextReview({
      currentIntervalDays: 3,
      passed: true,
      now: longGapNow,
      previousNextReviewAt: dueTs,
      reviewCount: 2,
    })
    // Must advance 3 -> 7 AND anchor to Oct 29 (+7d = Nov 5), NOT Jul 1 + 7d = Jul 8!
    expect(passAfterGap.intervalDays).toBe(7)
    expect(passAfterGap.decayed).toBe(false)
    expect(passAfterGap.overdueDaysAtReview).toBe(120)
    expect(passAfterGap.nextReviewAt).toBe('2026-11-05T10:00:00.000Z')
    expect(Date.parse(passAfterGap.nextReviewAt)).toBeGreaterThan(Date.parse(longGapNow))

    // Fail after a 365-day year-long gap resets to 1 day from now and marks decayed
    const yearLater = '2027-07-01T10:00:00.000Z'
    const failAfterYear = scheduleNextReview({
      currentIntervalDays: 21,
      passed: false,
      now: yearLater,
      previousNextReviewAt: dueTs,
      reviewCount: 6,
    })
    expect(failAfterYear.intervalDays).toBe(1)
    expect(failAfterYear.decayed).toBe(true)
    expect(failAfterYear.overdueDaysAtReview).toBe(365)
    expect(failAfterYear.nextReviewAt).toBe('2027-07-02T10:00:00.000Z')

    // Leap-year UTC arithmetic stays exact
    expect(addUtcDays('2024-02-28T12:00:00.000Z', 3).toISOString()).toBe('2024-03-02T12:00:00.000Z')
  })

  it('filters due items strictly (< now) and sorts by most overdue first across mixed/long gaps', () => {
    const now = '2026-11-29T12:00:00.000Z'

    expect(isReviewDue(null, now)).toBe(false)
    expect(isReviewDue(now, now)).toBe(false) // equal is NOT strictly in the past
    expect(isReviewDue('2026-11-29T11:59:59.999Z', now)).toBe(true)
    expect(computeOverdueMs('2026-11-29T11:59:59.000Z', now)).toBe(1000)

    const ordered = filterAndOrderDueReviews(
      [
        { formula_id: 'future-1', next_review_at: '2026-11-30T00:00:00.000Z' },
        { formula_id: 'exact-now', next_review_at: now },
        { formula_id: 'recent-1h', next_review_at: '2026-11-29T11:00:00.000Z' },
        { formula_id: 'long-gap-90d', next_review_at: '2026-08-31T12:00:00.000Z' },
        { formula_id: 'tie-b', next_review_at: '2026-11-25T12:00:00.000Z' },
        { formula_id: 'tie-a', next_review_at: '2026-11-25T12:00:00.000Z' },
        { formula_id: 'null-row', next_review_at: null },
      ],
      now
    )

    expect(ordered.map((r) => r.formula_id)).toEqual([
      'long-gap-90d',
      'tie-a',
      'tie-b',
      'recent-1h',
    ])
  })

  it('draws a single valid question index from the formula quiz pool', () => {
    expect(drawReviewQuestionIndex(3, () => 0.0)).toBe(0)
    expect(drawReviewQuestionIndex(3, () => 0.45)).toBe(1)
    expect(drawReviewQuestionIndex(3, () => 0.99)).toBe(2)
    expect(() => drawReviewQuestionIndex(0)).toThrow()
  })
})

// ── Reviews Service (GET /api/reviews/due + POST /api/reviews/submit) ─────────

describe('GET /api/reviews/due & POST /api/reviews/submit services', () => {
  const fixedNow = () => new Date('2026-11-29T12:00:00.000Z')

  it('returns 401 when unauthenticated', async () => {
    const admin = {} as SupabaseClient<Database>

    const dueRes = await getDueReviewsForUser({
      getAuthenticatedUser: async () => null,
      getAdminClient: () => admin,
      now: fixedNow,
    })
    expect(dueRes.status).toBe(401)

    const submitRes = await processReviewSubmission(
      { formulaId: 'cross-entropy', questionIndex: 0, answer: { type: 'mcq', selectedIndex: 2 } },
      {
        getAuthenticatedUser: async () => null,
        getAdminClient: () => admin,
        now: fixedNow,
      }
    )
    expect(submitRes.status).toBe(401)
  })

  it('returns overdue formulas ordered by most overdue with 1 sanitized question (never leaks answers)', async () => {
    const dbRows = [
      {
        formula_id: 'cross-entropy',
        status: 'mastered',
        mastered_at: '2026-11-20T12:00:00.000Z',
        last_reviewed_at: '2026-11-27T12:00:00.000Z',
        next_review_at: '2026-11-28T12:00:00.000Z', // 1 day overdue
        review_interval_days: 3,
        is_decayed: false,
        review_count: 1,
      },
      {
        formula_id: 'scaled-dot-product-attention',
        status: 'mastered',
        mastered_at: '2026-11-01T12:00:00.000Z',
        last_reviewed_at: null,
        next_review_at: '2026-11-10T12:00:00.000Z', // 19 days overdue (most overdue!)
        review_interval_days: 1,
        is_decayed: true,
        review_count: 2,
      },
    ]

    const admin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            not: () => ({
              lt: () => ({
                order: () => Promise.resolve({ data: dbRows, error: null }),
              }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>

    const res = await getDueReviewsForUser({
      getAuthenticatedUser: async () => ({ id: 'u1' }),
      getAdminClient: () => admin,
      getFormulaById: (id) => FORMULA_MAP[id],
      now: fixedNow,
      rng: () => 0.75, // index 2 (numeric)
    })

    expect(res.status).toBe(200)
    expect(res.body.count).toBe(2)

    const due = res.body.due as Array<Record<string, unknown>>
    expect(due[0]!.formulaId).toBe('scaled-dot-product-attention')
    expect(due[0]!.overdueDays).toBe(19)
    expect(due[0]!.isDecayed).toBe(true)
    expect(due[0]!.questionIndex).toBe(2)

    expect(due[1]!.formulaId).toBe('cross-entropy')
    expect(due[1]!.overdueDays).toBe(1)

    // Ensure no answer keys or explanations leak pre-submission
    const serialized = JSON.stringify(res.body)
    expect(serialized).not.toContain('correctIndex')
    expect(serialized).not.toContain('Exact target is 8.')
    expect('answer' in (due[0]!.question as Record<string, unknown>)).toBe(false)
  })

  it('grades 1-question review server-side: pass moves to next interval; fail resets to 1d & marks decayed', async () => {
    const updatedPayloads: Record<string, unknown>[] = []

    function makeAdminWithRow(row: Record<string, unknown>) {
      return {
        from: (table: string) => {
          if (table === 'progress') {
            return {
              select: (cols?: string) => ({
                eq: () => {
                  if (cols === 'formula_id, status, first_read_at') {
                    return Promise.resolve({ data: [row], error: null })
                  }
                  return {
                    eq: () => ({
                      maybeSingle: () => Promise.resolve({ data: row, error: null }),
                    }),
                  }
                },
              }),
              update: (payload: Record<string, unknown>) => {
                updatedPayloads.push(payload)
                return {
                  eq: () => ({
                    eq: () => Promise.resolve({ error: null }),
                  }),
                }
              },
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
          if (table === 'profiles' || table === 'streaks') {
            return {
              select: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
              }),
              upsert: async () => ({ error: null }),
            }
          }
          if (table === 'user_badges') {
            return {
              select: () => ({ eq: async () => ({ data: [], error: null }) }),
              upsert: () => ({ select: async () => ({ data: [], error: null }) }),
            }
          }
          if (table === 'badges') {
            return { upsert: async () => ({ error: null }) }
          }
          throw new Error(`Unexpected table: ${table}`)
        },
      } as unknown as SupabaseClient<Database>
    }

    // 1. Pass at interval 3 -> moves to 7 days and clears decayed flag
    const passAdmin = makeAdminWithRow({
      formula_id: 'cross-entropy',
      status: 'mastered',
      mastered_at: '2026-11-15T12:00:00.000Z',
      last_reviewed_at: '2026-11-26T12:00:00.000Z',
      next_review_at: '2026-11-28T12:00:00.000Z',
      review_interval_days: 3,
      is_decayed: true,
      review_count: 1,
    })

    const passRes = await processReviewSubmission(
      {
        formulaId: 'cross-entropy',
        questionIndex: 2,
        answer: { type: 'numeric', value: 7.999 }, // within 8 ± 0.001
      },
      {
        getAuthenticatedUser: async () => ({ id: 'u1' }),
        getAdminClient: () => passAdmin,
        getFormulaById: (id) => FORMULA_MAP[id],
        now: fixedNow,
      }
    )

    expect(passRes.status).toBe(200)
    expect(passRes.body.passed).toBe(true)
    expect(passRes.body.intervalDays).toBe(7)
    expect(passRes.body.isDecayed).toBe(false)
    expect(passRes.body.nextReviewAt).toBe('2026-12-06T12:00:00.000Z')
    expect(updatedPayloads[0]).toMatchObject({
      review_interval_days: 7,
      is_decayed: false,
      review_count: 2,
      next_review_at: '2026-12-06T12:00:00.000Z',
    })

    // 2. Fail at interval 21 -> resets to 1 day and marks is_decayed = true
    const failAdmin = makeAdminWithRow({
      formula_id: 'cross-entropy',
      status: 'mastered',
      mastered_at: '2026-10-01T12:00:00.000Z',
      last_reviewed_at: '2026-11-01T12:00:00.000Z',
      next_review_at: '2026-11-22T12:00:00.000Z',
      review_interval_days: 21,
      is_decayed: false,
      review_count: 4,
    })

    const failRes = await processReviewSubmission(
      {
        formulaId: 'cross-entropy',
        questionIndex: 0,
        answer: { type: 'mcq', selectedIndex: 0 }, // wrong (correctIndex is 2)
      },
      {
        getAuthenticatedUser: async () => ({ id: 'u1' }),
        getAdminClient: () => failAdmin,
        getFormulaById: (id) => FORMULA_MAP[id],
        now: fixedNow,
      }
    )

    expect(failRes.status).toBe(200)
    expect(failRes.body.passed).toBe(false)
    expect(failRes.body.intervalDays).toBe(1)
    expect(failRes.body.isDecayed).toBe(true)
    expect(failRes.body.nextReviewAt).toBe('2026-11-30T12:00:00.000Z')
    expect(failRes.body.explanation).toBe('C is index 2.')
    expect(updatedPayloads[1]).toMatchObject({
      review_interval_days: 1,
      is_decayed: true,
      review_count: 5,
      next_review_at: '2026-11-30T12:00:00.000Z',
    })
  })
})
