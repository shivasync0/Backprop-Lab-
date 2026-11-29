import 'server-only'

import type {
  FormulaQuizQuestion,
  McqQuizQuestion,
  NumericQuizQuestion,
} from '@/lib/content-schema'

export const QUIZ_QUESTION_COUNT = 3
export const MASTERY_PASS_SCORE = 2

/** A single client-submitted answer; discriminated by the question type. */
export type SubmittedAnswer =
  { type: 'mcq'; selectedIndex: number } | { type: 'numeric'; value: number }

/** Grading result for a single question (returned to client ONLY after submission). */
export interface QuestionResult {
  questionIndex: number
  correct: boolean
  explanation: string | null
  correctIndex?: number
  correctAnswer?: number
}

/** Overall grading result for a 3-question quiz. */
export interface QuizGradeResult {
  score: number
  passed: boolean
  results: [QuestionResult, QuestionResult, QuestionResult]
}

/**
 * Grades a single MCQ question.
 * Correct when `selectedIndex` is a valid integer option index matching `correctIndex`.
 */
export function gradeMcq(question: McqQuizQuestion, answer: SubmittedAnswer): boolean {
  if (answer.type !== 'mcq') return false
  if (!Number.isInteger(answer.selectedIndex)) return false
  return answer.selectedIndex === question.correctIndex
}

/**
 * Grades a single numeric question against `question.tolerance`.
 * - When `tolerance === 0`, requires exact numeric equality (`answer.value === question.answer`).
 * - When `tolerance > 0`, compares `|submitted - answer| <= tolerance + fpUlpMargin` so decimal
 *   boundary inputs like `7.999` for `8 ± 0.001` are not rejected due to IEEE-754 rounding.
 */
export function gradeNumeric(question: NumericQuizQuestion, answer: SubmittedAnswer): boolean {
  if (answer.type !== 'numeric') return false
  if (
    !Number.isFinite(answer.value) ||
    !Number.isFinite(question.answer) ||
    !Number.isFinite(question.tolerance) ||
    question.tolerance < 0
  ) {
    return false
  }

  if (question.tolerance === 0) {
    return answer.value === question.answer
  }

  const diff = Math.abs(answer.value - question.answer)
  const magnitude = Math.max(Math.abs(question.answer), Math.abs(answer.value), question.tolerance)
  const fpUlpMargin = Number.EPSILON * magnitude * 8

  return diff <= question.tolerance + fpUlpMargin
}

/**
 * Grades a full 3-question quiz strictly on the server against `questions`
 * loaded from the server-side content index.
 */
export function gradeQuiz(
  questions: readonly FormulaQuizQuestion[],
  answers: readonly SubmittedAnswer[]
): QuizGradeResult {
  if (questions.length !== QUIZ_QUESTION_COUNT || answers.length !== QUIZ_QUESTION_COUNT) {
    throw new Error(
      `gradeQuiz expects exactly ${QUIZ_QUESTION_COUNT} questions and ${QUIZ_QUESTION_COUNT} answers, got ${questions.length}q ${answers.length}a`
    )
  }

  const results = questions.map((question, i): QuestionResult => {
    const answer = answers[i]!

    if (question.type === 'mcq') {
      const correct = gradeMcq(question, answer)
      return {
        questionIndex: i,
        correct,
        explanation: question.explanation ?? null,
        correctIndex: question.correctIndex,
      }
    }

    const correct = gradeNumeric(question, answer)
    return {
      questionIndex: i,
      correct,
      explanation: question.explanation,
      correctAnswer: question.answer,
    }
  }) as [QuestionResult, QuestionResult, QuestionResult]

  const score = results.filter((r) => r.correct).length

  return {
    score,
    passed: score >= MASTERY_PASS_SCORE,
    results,
  }
}
