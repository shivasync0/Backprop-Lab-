/**
 * Vitest unit tests for quiz sanitization, MCQ shuffling, server-side grading,
 * IEEE-754 & zero tolerance edge cases, progress/mastery state transitions,
 * and the 10-attempts/formula/day rate limit.
 */

import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { McqQuizQuestion, NumericQuizQuestion } from '@/lib/content-schema'
import type { FormulaIndexEntry } from '@/lib/content-validator'
import { shuffleMcqOptions, toClientQuizQuestions } from '@/lib/quiz-questions'
import type { Database } from '@/types'

// server-only throws outside RSC/Route contexts in Vitest; stub it for unit tests
vi.mock('server-only', () => ({}))

import { gradeMcq, gradeNumeric, gradeQuiz, type SubmittedAnswer } from '@/lib/server/gradeQuiz'
import {
  countAttemptsToday,
  DAILY_QUIZ_ATTEMPT_LIMIT,
  processQuizSubmission,
  updateProgressAfterQuiz,
  type ExistingProgressSnapshot,
} from '@/lib/server/quiz-service'

// ── Fixtures ──────────────────────────────────────────────────────────────────

const MCQ_1: McqQuizQuestion = {
  type: 'mcq',
  prompt: 'What is 2 + 2?',
  options: ['3', '4', '5', '6'],
  correctIndex: 1,
  explanation: '2 + 2 equals 4.',
}

const MCQ_2: McqQuizQuestion = {
  type: 'mcq',
  prompt: 'What is 3 * 3?',
  options: ['6', '9', '12', '15'],
  correctIndex: 1,
  explanation: '3 * 3 equals 9.',
}

const NUMERIC: NumericQuizQuestion = {
  type: 'numeric',
  prompt: 'What is sqrt(64)?',
  answer: 8,
  tolerance: 0.001,
  explanation: 'sqrt(64) = 8.',
}

const SAMPLE_FORMULA: FormulaIndexEntry = {
  id: 'cross-entropy',
  title: 'Cross-Entropy Loss',
  section: 'probability-and-entropy',
  order: 1,
  prerequisites: [],
  difficulty: 1,
  estMinutes: 8,
  sources: [{ title: 'Shannon 1948', url: 'https://example.com' }],
  quiz: [MCQ_1, MCQ_2, NUMERIC],
  filePath: 'content/formulas/cross-entropy.mdx',
  sectionNumber: 2,
  sectionTitle: 'Probability & Entropy',
}

interface FakeDbOptions {
  attemptCount?: number
  attemptCountError?: string | null
  insertAttemptError?: string | null
  existingProgress?: ExistingProgressSnapshot | null
  selectProgressError?: string | null
  upsertProgressError?: string | null
}

function makeFakeAdminClient(opts: FakeDbOptions = {}) {
  const insertedAttempts: Record<string, unknown>[] = []
  const upsertedProgress: Record<string, unknown>[] = []

  const admin = {
    from: (table: string) => {
      if (table === 'quiz_attempts') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                gte: () =>
                  Promise.resolve({
                    count: opts.attemptCount ?? 0,
                    error: opts.attemptCountError ? { message: opts.attemptCountError } : null,
                  }),
              }),
            }),
          }),
          insert: (row: Record<string, unknown>) => {
            if (opts.insertAttemptError) {
              return Promise.resolve({ error: { message: opts.insertAttemptError } })
            }
            insertedAttempts.push(row)
            return Promise.resolve({ error: null })
          },
        }
      }

      if (table === 'progress') {
        return {
          select: (cols?: string) => ({
            eq: (col1: string, val1: string) => {
              if (cols === 'formula_id, status, first_read_at') {
                return Promise.resolve({
                  data: [
                    {
                      formula_id: val1,
                      status: opts.existingProgress?.status ?? 'mastered',
                      first_read_at: null,
                    },
                  ],
                  error: null,
                })
              }
              return {
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: opts.existingProgress ?? null,
                      error: opts.selectProgressError
                        ? { message: opts.selectProgressError }
                        : null,
                    }),
                }),
              }
            },
          }),
          upsert: (row: Record<string, unknown>) => {
            if (opts.upsertProgressError) {
              return Promise.resolve({ error: { message: opts.upsertProgressError } })
            }
            upsertedProgress.push(row)
            return Promise.resolve({ error: null })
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

  return { admin, insertedAttempts, upsertedProgress }
}

// ── Client sanitization & shuffling ───────────────────────────────────────────

describe('toClientQuizQuestions & shuffleMcqOptions', () => {
  it('strips correctIndex, numeric answer, and explanations before sending to client', () => {
    const clientQs = toClientQuizQuestions(SAMPLE_FORMULA.quiz)
    expect(clientQs).toHaveLength(3)

    const serialized = JSON.stringify(clientQs)
    expect(serialized).not.toContain('correctIndex')
    expect(serialized).not.toContain(MCQ_1.explanation!)
    expect(serialized).not.toContain(NUMERIC.explanation)

    expect(clientQs[0]).toEqual({
      type: 'mcq',
      prompt: MCQ_1.prompt,
      options: MCQ_1.options,
    })
    expect(clientQs[2]).toEqual({
      type: 'numeric',
      prompt: NUMERIC.prompt,
      tolerance: NUMERIC.tolerance,
    })
    expect('answer' in clientQs[2]!).toBe(false)
  })

  it('shuffles MCQ options while preserving exact originalIndex mapping', () => {
    const deterministicRng = (() => {
      const seq = [0.2, 0.7, 0.1]
      let i = 0
      return () => seq[i++ % seq.length]!
    })()

    const shuffled = shuffleMcqOptions(MCQ_1.options, deterministicRng)
    expect(shuffled).toHaveLength(4)
    expect(shuffled.map((o) => o.originalIndex).sort()).toEqual([0, 1, 2, 3])
    for (const item of shuffled) {
      expect(item.label).toBe(MCQ_1.options[item.originalIndex])
    }
    expect(shuffled.map((o) => o.originalIndex)).not.toEqual([0, 1, 2, 3])
  })
})

// ── gradeMcq ──────────────────────────────────────────────────────────────────

describe('gradeMcq', () => {
  it('accepts matching correctIndex', () => {
    expect(gradeMcq(MCQ_1, { type: 'mcq', selectedIndex: 1 })).toBe(true)
  })

  it('rejects non-matching indices, non-integers, and numeric answers', () => {
    expect(gradeMcq(MCQ_1, { type: 'mcq', selectedIndex: 0 })).toBe(false)
    expect(gradeMcq(MCQ_1, { type: 'mcq', selectedIndex: 1.5 })).toBe(false)
    expect(gradeMcq(MCQ_1, { type: 'numeric', value: 1 })).toBe(false)
  })
})

// ── gradeNumeric & tolerance edge cases ───────────────────────────────────────

describe('gradeNumeric tolerance edge cases', () => {
  it('accepts exact target value', () => {
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: 8 })).toBe(true)
  })

  it('accepts both positive and negative decimal boundary values despite IEEE-754 representation error', () => {
    // Notice in JS: Math.abs(7.999 - 8) === 0.001000000000000334 > 0.001
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: 8.001 })).toBe(true)
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: 7.999 })).toBe(true)

    // And for negative targets: Math.abs(-3.6 - (-3.5)) === 0.10000000000000009 > 0.1
    const negativeQ: NumericQuizQuestion = {
      type: 'numeric',
      prompt: 'neg',
      answer: -3.5,
      tolerance: 0.1,
      explanation: 'e',
    }
    expect(gradeNumeric(negativeQ, { type: 'numeric', value: -3.4 })).toBe(true)
    expect(gradeNumeric(negativeQ, { type: 'numeric', value: -3.6 })).toBe(true)
    expect(gradeNumeric(negativeQ, { type: 'numeric', value: -3.601 })).toBe(false)
    expect(gradeNumeric(negativeQ, { type: 'numeric', value: -3.399 })).toBe(false)
  })

  it('rejects values just outside positive tolerance', () => {
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: 8.0011 })).toBe(false)
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: 7.9989 })).toBe(false)
  })

  it('handles very small tolerances accurately without false positives from fixed floor margins', () => {
    const tinyQ: NumericQuizQuestion = {
      type: 'numeric',
      prompt: 'tiny',
      answer: 1e-12,
      tolerance: 1e-15,
      explanation: 'e',
    }
    expect(gradeNumeric(tinyQ, { type: 'numeric', value: 1e-12 + 1e-15 })).toBe(true)
    expect(gradeNumeric(tinyQ, { type: 'numeric', value: 1e-12 + 3e-15 })).toBe(false)
  })

  it('handles zero tolerance strictly (accepts exact only, rejects tiny deviations)', () => {
    const exactQ: NumericQuizQuestion = {
      type: 'numeric',
      prompt: 'exact',
      answer: 42,
      tolerance: 0,
      explanation: 'Exactly 42',
    }
    expect(gradeNumeric(exactQ, { type: 'numeric', value: 42 })).toBe(true)
    expect(gradeNumeric(exactQ, { type: 'numeric', value: 42 + 1e-13 })).toBe(false)
    expect(gradeNumeric(exactQ, { type: 'numeric', value: 41.999999 })).toBe(false)

    const zeroQ: NumericQuizQuestion = {
      type: 'numeric',
      prompt: 'zero',
      answer: 0,
      tolerance: 0,
      explanation: 'Zero',
    }
    expect(gradeNumeric(zeroQ, { type: 'numeric', value: -0 })).toBe(true)
  })

  it('rejects NaN, Infinity, -Infinity, and mcq answers', () => {
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: NaN })).toBe(false)
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: Infinity })).toBe(false)
    expect(gradeNumeric(NUMERIC, { type: 'numeric', value: -Infinity })).toBe(false)
    expect(gradeNumeric(NUMERIC, { type: 'mcq', selectedIndex: 1 })).toBe(false)
  })
})

// ── gradeQuiz ─────────────────────────────────────────────────────────────────

describe('gradeQuiz', () => {
  it('passes with mastery threshold >= 2/3 and fails below 2/3', () => {
    const threeOfThree: SubmittedAnswer[] = [
      { type: 'mcq', selectedIndex: 1 },
      { type: 'mcq', selectedIndex: 1 },
      { type: 'numeric', value: 8 },
    ]
    expect(gradeQuiz(SAMPLE_FORMULA.quiz, threeOfThree)).toMatchObject({
      score: 3,
      passed: true,
    })

    const twoOfThree: SubmittedAnswer[] = [
      { type: 'mcq', selectedIndex: 1 },
      { type: 'mcq', selectedIndex: 0 },
      { type: 'numeric', value: 7.999 },
    ]
    expect(gradeQuiz(SAMPLE_FORMULA.quiz, twoOfThree)).toMatchObject({
      score: 2,
      passed: true,
    })

    const oneOfThree: SubmittedAnswer[] = [
      { type: 'mcq', selectedIndex: 0 },
      { type: 'mcq', selectedIndex: 0 },
      { type: 'numeric', value: 8 },
    ]
    expect(gradeQuiz(SAMPLE_FORMULA.quiz, oneOfThree)).toMatchObject({
      score: 1,
      passed: false,
    })
  })

  it('throws if question/answer array length is not 3', () => {
    expect(() => gradeQuiz([], [])).toThrow('gradeQuiz expects exactly 3')
  })
})

// ── POST /api/quiz/submit service, mastery state & 10/day rate limit ──────────

describe('processQuizSubmission & rate limit', () => {
  const fixedNow = () => new Date('2026-11-29T10:00:00.000Z')
  const validPassingBody = {
    formulaId: 'cross-entropy',
    answers: [
      { type: 'mcq', selectedIndex: 1 },
      { type: 'mcq', selectedIndex: 0 }, // 1 wrong
      { type: 'numeric', value: 8.001 }, // within tolerance -> 2/3 pass
    ],
  }
  const validFailingBody = {
    formulaId: 'cross-entropy',
    answers: [
      { type: 'mcq', selectedIndex: 1 },
      { type: 'mcq', selectedIndex: 0 },
      { type: 'numeric', value: 9 }, // outside tolerance -> 1/3 fail
    ],
  }

  it('rejects unauthenticated requests with 401', async () => {
    const { admin } = makeFakeAdminClient()
    const res = await processQuizSubmission(validPassingBody, {
      getAuthenticatedUser: async () => null,
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })
    expect(res.status).toBe(401)
  })

  it('rejects invalid payload shapes and answer-type mismatches with 400', async () => {
    const { admin } = makeFakeAdminClient()
    const badTypeRes = await processQuizSubmission(
      {
        formulaId: 'cross-entropy',
        answers: [
          { type: 'numeric', value: 1 }, // expected mcq
          { type: 'mcq', selectedIndex: 1 },
          { type: 'numeric', value: 8 },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-1' }),
        getAdminClient: () => admin,
        getFormulaById: () => SAMPLE_FORMULA,
        now: fixedNow,
      }
    )
    expect(badTypeRes.status).toBe(400)
  })

  it('grades server-side, inserts quiz_attempt, and sets mastered + next_review_at = now + 1 day when score >= 2', async () => {
    const { admin, insertedAttempts, upsertedProgress } = makeFakeAdminClient({ attemptCount: 2 })

    const res = await processQuizSubmission(validPassingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })

    expect(res.status).toBe(200)
    expect(res.body.score).toBe(2)
    expect(res.body.passed).toBe(true)
    expect(res.body.newState).toBe('MASTERED')
    expect(res.body.attemptsToday).toBe(3)
    expect(res.body.attemptsRemaining).toBe(7)
    expect(res.body.nextReviewAt).toBe('2026-11-30T10:00:00.000Z')

    expect(insertedAttempts).toHaveLength(1)
    expect(insertedAttempts[0]).toMatchObject({
      user_id: 'user-1',
      formula_id: 'cross-entropy',
      score: 2,
      passed: true,
      created_at: '2026-11-29T10:00:00.000Z',
    })

    expect(upsertedProgress).toHaveLength(1)
    expect(upsertedProgress[0]).toMatchObject({
      user_id: 'user-1',
      formula_id: 'cross-entropy',
      status: 'mastered',
      quiz_best: 2,
      mastered_at: '2026-11-29T10:00:00.000Z',
      next_review_at: '2026-11-30T10:00:00.000Z',
    })
  })

  it('sets practiced (NOT mastered) and leaves mastered_at & next_review_at null when score < 2', async () => {
    const { admin, insertedAttempts, upsertedProgress } = makeFakeAdminClient({
      existingProgress: {
        status: 'read',
        quiz_best: 0,
        practiced_at: null,
        mastered_at: null,
        next_review_at: null,
      },
    })

    const res = await processQuizSubmission(validFailingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })

    expect(res.status).toBe(200)
    expect(res.body.score).toBe(1)
    expect(res.body.passed).toBe(false)
    expect(res.body.newState).toBe('PRACTICED')
    expect(res.body.nextReviewAt).toBeNull()

    expect(insertedAttempts).toHaveLength(1)
    expect(upsertedProgress[0]).toMatchObject({
      status: 'practiced',
      quiz_best: 1,
      practiced_at: '2026-11-29T10:00:00.000Z',
      mastered_at: null,
      next_review_at: null,
    })
  })

  it('preserves quiz_best=3 and existing mastered status when retaking with a lower score', async () => {
    const { admin, upsertedProgress } = makeFakeAdminClient({
      existingProgress: {
        status: 'mastered',
        quiz_best: 3,
        practiced_at: '2026-11-20T08:00:00.000Z',
        mastered_at: '2026-11-21T08:00:00.000Z',
        next_review_at: '2026-11-22T08:00:00.000Z',
      },
    })

    const res = await processQuizSubmission(validPassingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })

    expect(res.status).toBe(200)
    expect(res.body.score).toBe(2)
    expect(res.body.quizBest).toBe(3)
    expect(upsertedProgress[0]).toMatchObject({
      status: 'mastered',
      quiz_best: 3,
      practiced_at: '2026-11-20T08:00:00.000Z',
      mastered_at: '2026-11-21T08:00:00.000Z',
      last_reviewed_at: '2026-11-29T10:00:00.000Z',
      next_review_at: '2026-11-30T10:00:00.000Z',
    })

    // Also verify failing retake never downgrades mastered or quiz_best
    const failRetake = await processQuizSubmission(validFailingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })
    expect(failRetake.body.newState).toBe('MASTERED')
    expect(failRetake.body.quizBest).toBe(3)
    expect(upsertedProgress[1]).toMatchObject({
      status: 'mastered',
      quiz_best: 3,
      mastered_at: '2026-11-21T08:00:00.000Z',
      next_review_at: '2026-11-22T08:00:00.000Z',
    })
  })

  it('allows the 10th attempt (9 prior today) and blocks the 11th attempt (10 prior today) with 429', async () => {
    const tenthDb = makeFakeAdminClient({ attemptCount: DAILY_QUIZ_ATTEMPT_LIMIT - 1 })
    const allowedRes = await processQuizSubmission(validFailingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => tenthDb.admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })
    expect(allowedRes.status).toBe(200)
    expect(allowedRes.body.attemptsToday).toBe(10)
    expect(allowedRes.body.attemptsRemaining).toBe(0)
    expect(tenthDb.insertedAttempts).toHaveLength(1)

    const eleventhDb = makeFakeAdminClient({ attemptCount: DAILY_QUIZ_ATTEMPT_LIMIT })
    const blockedRes = await processQuizSubmission(validPassingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => eleventhDb.admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })
    expect(blockedRes.status).toBe(429)
    expect(blockedRes.body.attemptsRemaining).toBe(0)
    expect(eleventhDb.insertedAttempts).toHaveLength(0)
    expect(eleventhDb.upsertedProgress).toHaveLength(0)
  })

  it('fails closed with 500 when countAttemptsToday query errors', async () => {
    const { admin } = makeFakeAdminClient({ attemptCountError: 'DB unavailable' })
    const lookup = await countAttemptsToday(admin, 'u1', 'cross-entropy', fixedNow().getTime())
    expect(lookup.error).toBe('DB unavailable')

    const res = await processQuizSubmission(validPassingBody, {
      getAuthenticatedUser: async () => ({ id: 'user-1' }),
      getAdminClient: () => admin,
      getFormulaById: () => SAMPLE_FORMULA,
      now: fixedNow,
    })
    expect(res.status).toBe(500)
  })
})

describe('updateProgressAfterQuiz helper', () => {
  it('propagates select errors cleanly', async () => {
    const { admin } = makeFakeAdminClient({ selectProgressError: 'Timeout' })
    const res = await updateProgressAfterQuiz(
      admin,
      'u1',
      'cross-entropy',
      2,
      true,
      '2026-11-29T10:00:00.000Z'
    )
    expect(res.error).toBe('Timeout')
  })
})
