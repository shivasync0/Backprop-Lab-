import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { FormulaIndexEntry } from '@/lib/content-validator'
import { FORMULAS_BY_ID } from '@/lib/generated'
import { toClientQuizQuestions, type ClientQuizQuestion } from '@/lib/quiz-questions'
import {
  computeOverdueDays,
  computeOverdueMs,
  drawReviewQuestionIndex,
  filterAndOrderDueReviews,
  scheduleNextReview,
} from '@/lib/review-scheduler'
import {
  recordQualifyingActivity,
  type QualifyingActivityResult,
} from '@/lib/server/gamification-service'
import type { QualifyingEventKind } from '@/lib/streaks'
import { gradeSingleQuestion, type SubmittedAnswer } from '@/lib/server/gradeQuiz'
import type { Database } from '@/types'

const mcqAnswerSchema = z.object({
  type: z.literal('mcq'),
  selectedIndex: z.number().int().min(0).max(3),
})

const numericAnswerSchema = z.object({
  type: z.literal('numeric'),
  value: z.number().finite(),
})

export const reviewSubmitBodySchema = z.object({
  formulaId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'formulaId must be a valid slug'),
  questionIndex: z.number().int().min(0).max(2),
  answer: z.discriminatedUnion('type', [mcqAnswerSchema, numericAnswerSchema]),
})

export type ReviewSubmitBody = z.infer<typeof reviewSubmitBodySchema>

export interface DueReviewItem {
  formulaId: string
  title: string
  section: string
  sectionNumber: number
  sectionTitle: string
  difficulty: number
  reviewIntervalDays: number
  isDecayed: boolean
  reviewCount: number
  masteredAt: string | null
  lastReviewedAt: string | null
  nextReviewAt: string
  overdueMs: number
  overdueDays: number
  questionIndex: number
  question: ClientQuizQuestion
}

export interface ReviewRouteDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>
  getAdminClient: () => SupabaseClient<Database>
  getFormulaById?: (formulaId: string) => FormulaIndexEntry | undefined
  now?: () => Date
  rng?: () => number
  recordActivity?: (
    admin: SupabaseClient<Database>,
    userId: string,
    eventKind: QualifyingEventKind,
    options?: { now?: Date }
  ) => Promise<QualifyingActivityResult>
}

export interface ReviewRouteResult {
  status: number
  body: Record<string, unknown>
}

interface DueProgressRow {
  formula_id: string
  status: string
  mastered_at: string | null
  last_reviewed_at: string | null
  next_review_at: string | null
  review_interval_days?: number | null
  is_decayed?: boolean | null
  review_count?: number | null
}

/**
 * Fetches formulas whose `next_review_at` is strictly in the past, ordered by most overdue first,
 * and draws 1 sanitized review question from each formula's 3-question pool.
 */
export async function getDueReviewsForUser(deps: ReviewRouteDeps): Promise<ReviewRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. RELOAD OR SIGN IN AS GUEST TO LOAD DUE REVIEWS.' },
    }
  }

  const nowDate = deps.now ? deps.now() : new Date()
  const nowIso = nowDate.toISOString()
  const admin = deps.getAdminClient()

  const { data, error } = await admin
    .from('progress')
    .select(
      'formula_id, status, mastered_at, last_reviewed_at, next_review_at, review_interval_days, is_decayed, review_count'
    )
    .eq('user_id', user.id)
    .not('next_review_at', 'is', null)
    .lt('next_review_at', nowIso)
    .order('next_review_at', { ascending: true })

  if (error) {
    return {
      status: 500,
      body: { error: 'COULD NOT LOAD DUE REVIEWS. RELOAD THE PAGE IN A MOMENT.' },
    }
  }

  const orderedRows = filterAndOrderDueReviews((data ?? []) as DueProgressRow[], nowDate)
  const rng = deps.rng ?? Math.random

  const due: DueReviewItem[] = []
  for (const row of orderedRows) {
    const formula = deps.getFormulaById
      ? deps.getFormulaById(row.formula_id)
      : FORMULAS_BY_ID[row.formula_id]
    if (!formula || !row.next_review_at) continue

    const questionIndex = drawReviewQuestionIndex(formula.quiz.length, rng)
    const sanitized = toClientQuizQuestions([formula.quiz[questionIndex]!])[0]!

    due.push({
      formulaId: formula.id,
      title: formula.title,
      section: formula.section,
      sectionNumber: formula.sectionNumber,
      sectionTitle: formula.sectionTitle,
      difficulty: formula.difficulty,
      reviewIntervalDays: row.review_interval_days ?? 1,
      isDecayed: Boolean(row.is_decayed),
      reviewCount: row.review_count ?? 0,
      masteredAt: row.mastered_at,
      lastReviewedAt: row.last_reviewed_at,
      nextReviewAt: row.next_review_at,
      overdueMs: computeOverdueMs(row.next_review_at, nowDate),
      overdueDays: computeOverdueDays(row.next_review_at, nowDate),
      questionIndex,
      question: sanitized,
    })
  }

  return {
    status: 200,
    body: {
      now: nowIso,
      count: due.length,
      due,
    },
  }
}

/**
 * Grades a 1-question review submission server-side and updates the spaced-repetition interval:
 * - Pass: advances along [1, 3, 7, 21] days, clears decayed flag, sets `next_review_at = now + interval`.
 * - Fail: resets interval to 1 day, marks `is_decayed = true`, sets `next_review_at = now + 1 day`.
 */
export async function processReviewSubmission(
  rawBody: unknown,
  deps: ReviewRouteDeps
): Promise<ReviewRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. RELOAD OR SIGN IN AS GUEST TO SUBMIT THIS REVIEW.' },
    }
  }

  const parsed = reviewSubmitBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: 'INVALID REVIEW SUBMISSION. PICK AN OPTION OR ENTER A NUMBER AND RETRY.',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    }
  }

  const { formulaId, questionIndex, answer } = parsed.data
  const formula = deps.getFormulaById ? deps.getFormulaById(formulaId) : FORMULAS_BY_ID[formulaId]
  if (!formula) {
    return {
      status: 404,
      body: { error: 'FORMULA NOT FOUND. OPEN /REVIEW TO REFRESH YOUR QUEUE.' },
    }
  }

  const question = formula.quiz[questionIndex]
  if (!question) {
    return {
      status: 400,
      body: { error: 'REVIEW QUESTION INDEX INVALID. RELOAD /REVIEW FOR A FRESH PROMPT.' },
    }
  }

  if (answer.type !== question.type) {
    return {
      status: 400,
      body: {
        error: `ANSWER TYPE (${answer.type.toUpperCase()}) DOES NOT MATCH ${question.type.toUpperCase()}. RELOAD AND RETRY.`,
      },
    }
  }

  const admin = deps.getAdminClient()
  const { data: existingRow, error: selectError } = await admin
    .from('progress')
    .select(
      'formula_id, status, mastered_at, last_reviewed_at, next_review_at, review_interval_days, is_decayed, review_count'
    )
    .eq('user_id', user.id)
    .eq('formula_id', formulaId)
    .maybeSingle()

  if (selectError) {
    return {
      status: 500,
      body: { error: 'COULD NOT LOAD FORMULA STATE. WAIT A MOMENT AND SUBMIT AGAIN.' },
    }
  }

  const existing = existingRow as DueProgressRow | null
  if (!existing || existing.status !== 'mastered') {
    return {
      status: 409,
      body: {
        error: 'NOT MASTERED YET. PASS THE 3-QUESTION CHECK ON THIS FORMULA BEFORE REVIEWING.',
      },
    }
  }

  const gradeResult = gradeSingleQuestion(question, answer as SubmittedAnswer, questionIndex)
  const nowDate = deps.now ? deps.now() : new Date()

  const nextSchedule = scheduleNextReview({
    currentIntervalDays: existing.review_interval_days ?? 1,
    passed: gradeResult.correct,
    now: nowDate,
    previousNextReviewAt: existing.next_review_at,
    reviewCount: existing.review_count ?? 0,
  })

  const { error: updateError } = await admin
    .from('progress')
    .update({
      last_reviewed_at: nextSchedule.lastReviewedAt,
      next_review_at: nextSchedule.nextReviewAt,
      review_interval_days: nextSchedule.intervalDays,
      is_decayed: nextSchedule.decayed,
      review_count: nextSchedule.reviewCount,
    })
    .eq('user_id', user.id)
    .eq('formula_id', formulaId)

  if (updateError) {
    return {
      status: 500,
      body: { error: 'COULD NOT SAVE REVIEW SCHEDULE. SUBMIT YOUR ANSWER AGAIN.' },
    }
  }

  let activityResult: QualifyingActivityResult | null = null
  if (gradeResult.correct) {
    const recordFn = deps.recordActivity ?? recordQualifyingActivity
    activityResult = await recordFn(admin, user.id, 'review_pass', { now: nowDate })
  }

  return {
    status: 200,
    body: {
      formulaId,
      questionIndex,
      passed: gradeResult.correct,
      correct: gradeResult.correct,
      explanation: gradeResult.explanation,
      correctIndex: gradeResult.correctIndex,
      correctAnswer: gradeResult.correctAnswer,
      intervalDays: nextSchedule.intervalDays,
      isDecayed: nextSchedule.decayed,
      lastReviewedAt: nextSchedule.lastReviewedAt,
      nextReviewAt: nextSchedule.nextReviewAt,
      reviewCount: nextSchedule.reviewCount,
      streak: activityResult?.streak ?? null,
      awardedBadges: activityResult?.awardedBadges ?? [],
    },
  }
}
