import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { FormulaIndexEntry } from '@/lib/content-validator'
import { FORMULAS_BY_ID } from '@/lib/generated'
import {
  recordQualifyingActivity,
  type QualifyingActivityResult,
} from '@/lib/server/gamification-service'
import { gradeQuiz, type SubmittedAnswer } from '@/lib/server/gradeQuiz'
import type { QualifyingEventKind } from '@/lib/streaks'
import type { Database, Json, ProgressStatus } from '@/types'

export const DAILY_QUIZ_ATTEMPT_LIMIT = 10
export const ONE_DAY_MS = 24 * 60 * 60 * 1000

const mcqAnswerSchema = z.object({
  type: z.literal('mcq'),
  selectedIndex: z.number().int().min(0).max(3),
})

const numericAnswerSchema = z.object({
  type: z.literal('numeric'),
  value: z.number().finite(),
})

const submittedAnswerSchema = z.discriminatedUnion('type', [mcqAnswerSchema, numericAnswerSchema])

export const quizSubmitBodySchema = z.object({
  formulaId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'formulaId must be a valid slug'),
  answers: z.array(submittedAnswerSchema).length(3, 'Must submit exactly 3 answers'),
})

export type QuizSubmitBody = z.infer<typeof quizSubmitBodySchema>

export interface QuizRouteDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>
  getAdminClient: () => SupabaseClient<Database>
  getFormulaById?: (formulaId: string) => FormulaIndexEntry | undefined
  now?: () => Date
  recordActivity?: (
    admin: SupabaseClient<Database>,
    userId: string,
    eventKind: QualifyingEventKind,
    options?: { now?: Date }
  ) => Promise<QualifyingActivityResult>
}

export interface QuizRouteResult {
  status: number
  body: Record<string, unknown>
}

export interface ExistingProgressSnapshot {
  status: ProgressStatus
  quiz_best: number
  practiced_at: string | null
  mastered_at: string | null
  next_review_at: string | null
}

/**
 * Counts quiz attempts by `(userId, formulaId)` over the past 24 hours.
 */
export async function countAttemptsToday(
  admin: SupabaseClient<Database>,
  userId: string,
  formulaId: string,
  nowMs: number = Date.now()
): Promise<{ count: number; error?: string }> {
  const sinceIso = new Date(nowMs - ONE_DAY_MS).toISOString()
  const { count, error } = await admin
    .from('quiz_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('formula_id', formulaId)
    .gte('created_at', sinceIso)

  if (error) {
    return { count: 0, error: error.message }
  }

  return { count: count ?? 0 }
}

/**
 * Upserts user progress after a graded quiz:
 * - Updates `quiz_best` monotonically (`max(previous, score)`).
 * - Sets `status = 'practiced'` if not yet mastered and `!passed`.
 * - Sets `status = 'mastered'`, `mastered_at`, and `next_review_at = now + 1 day`
 *   ONLY when `passed` (`score >= 2`). Never downgrades existing `mastered` status.
 */
export async function updateProgressAfterQuiz(
  admin: SupabaseClient<Database>,
  userId: string,
  formulaId: string,
  score: number,
  passed: boolean,
  nowIso: string
): Promise<{
  status: ProgressStatus
  quizBest: number
  masteredAt: string | null
  nextReviewAt: string | null
  error?: string
}> {
  const { data: existingRow, error: selectError } = await admin
    .from('progress')
    .select('status, quiz_best, practiced_at, mastered_at, next_review_at')
    .eq('user_id', userId)
    .eq('formula_id', formulaId)
    .maybeSingle()

  if (selectError) {
    return {
      status: 'unseen',
      quizBest: 0,
      masteredAt: null,
      nextReviewAt: null,
      error: selectError.message,
    }
  }

  const existing = existingRow as ExistingProgressSnapshot | null
  const wasMastered = existing?.status === 'mastered'
  const nextStatus: ProgressStatus = passed || wasMastered ? 'mastered' : 'practiced'
  const nextQuizBest = Math.max(existing?.quiz_best ?? 0, score)
  const nextPracticedAt = existing?.practiced_at ?? nowIso
  const nextMasteredAt = passed
    ? (existing?.mastered_at ?? nowIso)
    : (existing?.mastered_at ?? null)

  const plusOneDayIso = new Date(Date.parse(nowIso) + ONE_DAY_MS).toISOString()
  const nextReviewAt = passed ? plusOneDayIso : (existing?.next_review_at ?? null)
  const lastReviewedAt = wasMastered ? nowIso : null

  const { error: upsertError } = await admin.from('progress').upsert(
    {
      user_id: userId,
      formula_id: formulaId,
      status: nextStatus,
      quiz_best: nextQuizBest,
      practiced_at: nextPracticedAt,
      mastered_at: nextMasteredAt,
      last_reviewed_at: lastReviewedAt,
      next_review_at: nextReviewAt,
      ...(passed
        ? {
            review_interval_days: 1,
            is_decayed: false,
          }
        : {}),
    },
    { onConflict: 'user_id,formula_id' }
  )

  if (upsertError) {
    return {
      status: existing?.status ?? 'unseen',
      quizBest: existing?.quiz_best ?? 0,
      masteredAt: existing?.mastered_at ?? null,
      nextReviewAt: existing?.next_review_at ?? null,
      error: upsertError.message,
    }
  }

  return {
    status: nextStatus,
    quizBest: nextQuizBest,
    masteredAt: nextMasteredAt,
    nextReviewAt,
  }
}

/**
 * Orchestrates `POST /api/quiz/submit`:
 * authenticates user -> validates request -> loads server-side answers -> enforces 10/day/formula limit
 * -> grades server-side -> inserts `quiz_attempts` -> updates `progress`.
 */
export async function processQuizSubmission(
  rawBody: unknown,
  deps: QuizRouteDeps
): Promise<QuizRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. RELOAD OR SIGN IN AS GUEST TO SUBMIT THIS CHECK.' },
    }
  }

  const parsed = quizSubmitBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: 'INCOMPLETE SUBMISSION. ANSWER ALL 3 QUESTIONS AND SUBMIT AGAIN.',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    }
  }

  const { formulaId, answers } = parsed.data
  const formulaEntry = deps.getFormulaById
    ? deps.getFormulaById(formulaId)
    : FORMULAS_BY_ID[formulaId]

  if (!formulaEntry) {
    return {
      status: 404,
      body: { error: 'FORMULA NOT FOUND. CHECK THE URL OR PICK ONE FROM /LEARN.' },
    }
  }

  const questions = formulaEntry.quiz
  const typeMismatchIndex = questions.findIndex((q, idx) => answers[idx]?.type !== q.type)
  if (typeMismatchIndex !== -1) {
    return {
      status: 400,
      body: {
        error: `ANSWER ${typeMismatchIndex + 1} DOES NOT MATCH QUESTION TYPE (${questions[typeMismatchIndex]!.type.toUpperCase()}). RELOAD AND RETRY.`,
      },
    }
  }

  const admin = deps.getAdminClient()
  const nowDate = deps.now ? deps.now() : new Date()
  const nowMs = nowDate.getTime()
  const nowIso = nowDate.toISOString()

  const attemptsLookup = await countAttemptsToday(admin, user.id, formulaId, nowMs)
  if (attemptsLookup.error) {
    return {
      status: 500,
      body: { error: 'COULD NOT VERIFY DAILY ATTEMPT LIMIT. WAIT A MOMENT AND SUBMIT AGAIN.' },
    }
  }

  if (attemptsLookup.count >= DAILY_QUIZ_ATTEMPT_LIMIT) {
    return {
      status: 429,
      body: {
        error: `DAILY LIMIT HIT: MAX ${DAILY_QUIZ_ATTEMPT_LIMIT} ATTEMPTS PER FORMULA PER DAY. RE-READ THE WORKED EXAMPLE AND COME BACK TOMORROW.`,
        attemptsToday: attemptsLookup.count,
        attemptsRemaining: 0,
      },
    }
  }

  const gradeResult = gradeQuiz(questions, answers as readonly SubmittedAnswer[])

  const { error: insertError } = await admin.from('quiz_attempts').insert({
    user_id: user.id,
    formula_id: formulaId,
    answers: answers as unknown as Json,
    score: gradeResult.score,
    passed: gradeResult.passed,
    created_at: nowIso,
  })

  if (insertError) {
    return {
      status: 500,
      body: { error: 'CHECK NOT SAVED. SUBMIT YOUR ANSWERS AGAIN.' },
    }
  }

  const progressResult = await updateProgressAfterQuiz(
    admin,
    user.id,
    formulaId,
    gradeResult.score,
    gradeResult.passed,
    nowIso
  )

  if (progressResult.error) {
    return {
      status: 500,
      body: { error: 'ATTEMPT LOGGED, BUT PROGRESS UPDATE FAILED. RELOAD TO VERIFY YOUR STATE.' },
    }
  }

  let activityResult: QualifyingActivityResult | null = null
  if (gradeResult.passed) {
    const recordFn = deps.recordActivity ?? recordQualifyingActivity
    activityResult = await recordFn(admin, user.id, 'quiz_pass', { now: nowDate })
  }

  const attemptsToday = attemptsLookup.count + 1
  const attemptsRemaining = Math.max(0, DAILY_QUIZ_ATTEMPT_LIMIT - attemptsToday)

  return {
    status: 200,
    body: {
      score: gradeResult.score,
      passed: gradeResult.passed,
      newState: progressResult.status === 'mastered' ? 'MASTERED' : 'PRACTICED',
      quizBest: progressResult.quizBest,
      masteredAt: progressResult.masteredAt,
      nextReviewAt: progressResult.nextReviewAt,
      attemptsToday,
      attemptsRemaining,
      results: gradeResult.results,
      streak: activityResult?.streak ?? null,
      awardedBadges: activityResult?.awardedBadges ?? [],
    },
  }
}
