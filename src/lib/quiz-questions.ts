import type { FormulaQuizQuestion } from './content-schema'

/**
 * Client-safe MCQ question schema: intentionally omits `correctIndex` and `explanation`
 * so correct answers are never shipped to the browser before submission.
 */
export interface ClientMcqQuestion {
  type: 'mcq'
  prompt: string
  options: readonly [string, string, string, string]
}

/**
 * Client-safe numeric question schema: intentionally omits `answer` and `explanation`
 * so the expected value is never shipped to the browser before submission.
 */
export interface ClientNumericQuestion {
  type: 'numeric'
  prompt: string
  tolerance: number
}

export type ClientQuizQuestion = ClientMcqQuestion | ClientNumericQuestion

export interface ShuffledMcqOption {
  label: string
  originalIndex: number
}

/**
 * Strips server-only fields (`correctIndex`, `answer`, `explanation`) from quiz questions
 * before serializing props from a Server Component to a Client Component.
 */
export function toClientQuizQuestions(
  questions: readonly FormulaQuizQuestion[]
): ClientQuizQuestion[] {
  return questions.map((question): ClientQuizQuestion => {
    if (question.type === 'mcq') {
      return {
        type: 'mcq',
        prompt: question.prompt,
        options: [...question.options] as [string, string, string, string],
      }
    }

    return {
      type: 'numeric',
      prompt: question.prompt,
      tolerance: question.tolerance,
    }
  })
}

/**
 * Fisher-Yates shuffle returning option labels paired with their original server index (0..3).
 */
export function shuffleMcqOptions(
  options: readonly [string, string, string, string],
  rng: () => number = Math.random
): ShuffledMcqOption[] {
  const items: ShuffledMcqOption[] = options.map((label, originalIndex) => ({
    label,
    originalIndex,
  }))

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const temp = items[i]!
    items[i] = items[j]!
    items[j] = temp
  }

  return items
}

const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

/**
 * Parses a numeric answer string strictly, rejecting empty strings, whitespace,
 * trailing non-numeric characters (e.g. "2abc"), NaN, and Infinity.
 */
export function parseStrictFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed || !STRICT_NUMBER_RE.test(trimmed)) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}
