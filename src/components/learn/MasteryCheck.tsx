'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { DoodleLightbulb, DoodleStar } from '@/components/drawing'
import { Button, Stamp, SupportThankYouCard } from '@/components/ui'
import { Input } from '@/components/ui/Input'
import { notifyBadgesEarned, type AwardedBadgePayload } from '@/lib/badges'
import { trackQuizStart, trackQuizSubmit } from '@/lib/client/eventTracker'
import {
  parseStrictFiniteNumber,
  shuffleMcqOptions,
  type ClientMcqQuestion,
  type ClientNumericQuestion,
  type ClientQuizQuestion,
  type ShuffledMcqOption,
} from '@/lib/quiz-questions'
import { cn } from '@/lib/utils'

// ── Types ────────────────────────────────────────────────────────────────────

type SubmittedAnswer = { type: 'mcq'; selectedIndex: number } | { type: 'numeric'; value: number }

interface QuestionResult {
  questionIndex: number
  correct: boolean
  explanation: string | null
  correctIndex?: number
  correctAnswer?: number
}

interface QuizSubmitResponse {
  score: number
  passed: boolean
  newState: 'PRACTICED' | 'MASTERED'
  quizBest?: number
  masteredAt?: string | null
  nextReviewAt: string | null
  attemptsToday?: number
  attemptsRemaining?: number
  results: QuestionResult[]
  awardedBadges?: AwardedBadgePayload[]
  error?: string
}

function unshuffledOptions(
  options: readonly [string, string, string, string]
): ShuffledMcqOption[] {
  return options.map((label, originalIndex) => ({ label, originalIndex }))
}

// ── State machine ────────────────────────────────────────────────────────────

type QuizPhase = 'answering' | 'submitting' | 'results' | 'error'

interface QuizState {
  phase: QuizPhase
  currentQuestion: number
  answers: (SubmittedAnswer | null)[]
  numericInputs: Record<number, string>
  errorMessage: string | null
  attemptsRemaining: number | null
  submitResponse: QuizSubmitResponse | null
}

type QuizAction =
  | { type: 'SELECT_MCQ'; index: number }
  | { type: 'SET_NUMERIC'; value: string }
  | { type: 'PREV_QUESTION' }
  | { type: 'NEXT_QUESTION' }
  | { type: 'SUBMIT_START' }
  | { type: 'SUBMIT_SUCCESS'; response: QuizSubmitResponse }
  | { type: 'SUBMIT_ERROR'; message: string; attemptsRemaining?: number | null }
  | { type: 'RETRY' }

function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case 'SELECT_MCQ': {
      const answers = [...state.answers]
      answers[state.currentQuestion] = { type: 'mcq', selectedIndex: action.index }
      return { ...state, answers }
    }
    case 'SET_NUMERIC': {
      const answers = [...state.answers]
      const parsed = parseStrictFiniteNumber(action.value)
      answers[state.currentQuestion] = parsed !== null ? { type: 'numeric', value: parsed } : null
      return {
        ...state,
        numericInputs: { ...state.numericInputs, [state.currentQuestion]: action.value },
        answers,
      }
    }
    case 'PREV_QUESTION':
      return {
        ...state,
        currentQuestion: Math.max(0, state.currentQuestion - 1),
      }
    case 'NEXT_QUESTION':
      return {
        ...state,
        currentQuestion: Math.min(state.answers.length - 1, state.currentQuestion + 1),
      }
    case 'SUBMIT_START':
      return { ...state, phase: 'submitting', errorMessage: null }
    case 'SUBMIT_SUCCESS':
      return {
        ...state,
        phase: 'results',
        attemptsRemaining:
          typeof action.response.attemptsRemaining === 'number'
            ? action.response.attemptsRemaining
            : state.attemptsRemaining,
        submitResponse: action.response,
      }
    case 'SUBMIT_ERROR':
      return {
        ...state,
        phase: 'error',
        errorMessage: action.message,
        attemptsRemaining:
          action.attemptsRemaining !== undefined
            ? action.attemptsRemaining
            : state.attemptsRemaining,
      }
    case 'RETRY':
      return {
        ...state,
        phase: 'answering',
        currentQuestion: 0,
        answers: state.answers.map(() => null),
        numericInputs: {},
        errorMessage: null,
        submitResponse: null,
      }
    default:
      return state
  }
}

function createInitialQuizState(questionCount: number): QuizState {
  return {
    phase: 'answering',
    currentQuestion: 0,
    answers: Array.from({ length: questionCount }, () => null),
    numericInputs: {},
    errorMessage: null,
    attemptsRemaining: null,
    submitResponse: null,
  }
}

// ── Progress bar ─────────────────────────────────────────────────────────────

function QuizProgressBar({
  current,
  total,
  answeredCount,
}: {
  current: number
  total: number
  answeredCount: number
}) {
  const pct = total > 0 ? Math.round(((current + 1) / total) * 100) : 0
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className="font-mono text-label font-bold uppercase text-ink"
          data-testid="quiz-progress-label"
        >
          QUESTION {current + 1} / {total}
        </p>
        <span className="font-mono text-label uppercase text-ink">
          {answeredCount} / {total} ANSWERED
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={current + 1}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-label={`Question ${current + 1} of ${total}`}
        className="h-3 w-full rounded-none border-3 border-border bg-paper"
      >
        <div
          className="h-full bg-yellow transition-[width] duration-150 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

// ── MCQ question renderer ─────────────────────────────────────────────────────

function McqQuestion({
  question,
  shuffled,
  selectedOriginalIndex,
  onSelect,
}: {
  question: ClientMcqQuestion
  shuffled: readonly ShuffledMcqOption[]
  selectedOriginalIndex: number | null
  onSelect: (originalIndex: number) => void
}) {
  return (
    <div className="space-y-4">
      <p className="font-serif text-prose text-ink">{question.prompt}</p>
      <div className="space-y-2" role="radiogroup" aria-label="Answer choices">
        {shuffled.map(({ label, originalIndex }, displayIdx) => {
          const isSelected = selectedOriginalIndex === originalIndex

          return (
            <div key={originalIndex}>
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-original-index={originalIndex}
                onClick={() => onSelect(originalIndex)}
                className={cn(
                  'focus-ring transition-interact flex w-full cursor-pointer items-start gap-3 rounded-none border-3 p-3 text-left font-serif text-prose hover:translate-x-[2px] hover:translate-y-[2px]',
                  isSelected
                    ? 'border-blue bg-yellow text-on-yellow shadow-hard-sm'
                    : 'border-border bg-paper text-ink'
                )}
              >
                <span className="shrink-0 font-mono text-label font-bold uppercase">
                  {String.fromCharCode(65 + displayIdx)}.
                </span>
                <span>{label}</span>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Numeric question renderer ────────────────────────────────────────────────

function NumericQuestion({
  question,
  numericInput,
  onChange,
  inputRef,
}: {
  question: ClientNumericQuestion
  numericInput: string
  onChange: (value: string) => void
  inputRef: React.RefObject<HTMLInputElement>
}) {
  return (
    <div className="space-y-4">
      <p className="font-serif text-prose text-ink">{question.prompt}</p>
      <Input
        ref={inputRef}
        type="number"
        step="any"
        value={numericInput}
        onChange={(e) => onChange(e.target.value)}
        label="YOUR ANSWER"
        hint={
          question.tolerance > 0
            ? `ACCEPTED WITHIN ±${question.tolerance}`
            : 'EXACT NUMERIC ANSWER REQUIRED'
        }
        aria-label="Numeric answer"
      />
    </div>
  )
}

// ── Results panel ────────────────────────────────────────────────────────────

function ResultsPanel({
  response,
  formulaId,
  questions,
  submittedAnswers,
  onRetry,
  attemptsRemaining,
}: {
  response: QuizSubmitResponse
  formulaId: string
  questions: readonly ClientQuizQuestion[]
  submittedAnswers: readonly (SubmittedAnswer | null)[]
  onRetry: () => void
  attemptsRemaining: number | null
}) {
  const scoreColors = [
    'bg-red text-on-red',
    'bg-red text-on-red',
    'bg-yellow text-on-yellow',
    'bg-green text-on-green',
  ]
  const scoreColor = scoreColors[response.score] ?? 'bg-paper text-ink'

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('backprop:formula-state', {
        detail: {
          formulaId,
          state: response.newState,
          decayed: response.passed ? false : undefined,
        },
      })
    )
  }, [formulaId, response.newState, response.passed])

  return (
    <div className="space-y-6" data-testid="quiz-results">
      {/* Score banner */}
      <div
        className={cn(
          'rounded-wobbly border-2 border-border p-5 text-center shadow-hard-sm',
          scoreColor
        )}
      >
        {response.passed && (
          <div className="mb-3 flex items-center justify-center gap-3">
            <DoodleStar />
            <Stamp status="MASTERED" animate />
            <DoodleStar />
          </div>
        )}
        <p className="font-hand text-label font-bold uppercase">SCORE</p>
        <p className="font-display text-h1 font-bold" data-testid="quiz-score">
          {response.score} / {questions.length}
        </p>
        <p className="mt-1 font-hand text-label font-bold">
          {response.passed
            ? 'MASTERED. FIRST REVIEW SCHEDULED IN 1 DAY.'
            : 'NOT MASTERED YET. YOU READ IT. NOW PROVE IT. PASS AT LEAST 2 OF 3 QUESTIONS.'}
        </p>
      </div>

      {response.passed && <SupportThankYouCard />}

      {/* Per-question explanations */}
      <div className="space-y-4">
        {response.results.map((result, i) => {
          const question = questions[i]
          const submitted = submittedAnswers[i]
          if (!question) return null

          return (
            <div key={i} className="space-y-2 rounded-none border-3 border-border bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase text-ink">
                  Q{i + 1} · {question.type.toUpperCase()}
                </span>
                <span
                  className={cn(
                    'rounded-none border-2 border-border px-2 py-0.5 font-mono text-label font-bold uppercase',
                    result.correct ? 'bg-green text-on-green' : 'bg-red text-on-red'
                  )}
                >
                  {result.correct ? '✓ CORRECT' : '✗ INCORRECT'}
                </span>
              </div>

              <p className="font-serif text-prose text-ink">{question.prompt}</p>

              {!result.correct &&
                question.type === 'mcq' &&
                typeof result.correctIndex === 'number' && (
                  <p className="font-mono text-label font-bold uppercase text-ink">
                    CORRECT OPTION: {question.options[result.correctIndex]}
                  </p>
                )}

              {!result.correct &&
                question.type === 'numeric' &&
                typeof result.correctAnswer === 'number' && (
                  <p className="font-mono text-label font-bold uppercase text-ink">
                    CORRECT VALUE: {result.correctAnswer}
                    {submitted?.type === 'numeric' ? ` (YOU ENTERED ${submitted.value})` : ''}
                  </p>
                )}

              {result.explanation && (
                <div className="border-l-4 border-border bg-paper pl-3 pt-1">
                  <p className="font-mono text-label font-bold uppercase text-ink">EXPLANATION</p>
                  <p className="font-serif text-prose text-ink">{result.explanation}</p>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Next review */}
      {response.nextReviewAt && (
        <p className="font-mono text-label font-bold uppercase text-ink">
          NEXT REVIEW SCHEDULED:{' '}
          {new Date(response.nextReviewAt).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
        </p>
      )}

      {/* Retry controls */}
      {!response.passed && (attemptsRemaining === null || attemptsRemaining > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="sm" onClick={onRetry}>
            TRY AGAIN
          </Button>
          {attemptsRemaining !== null && (
            <span className="font-mono text-label uppercase text-ink">
              {attemptsRemaining} ATTEMPT{attemptsRemaining !== 1 ? 'S' : ''} LEFT TODAY
            </span>
          )}
        </div>
      )}

      {!response.passed && attemptsRemaining === 0 && (
        <p className="font-mono text-label font-bold uppercase text-ink">
          DAILY LIMIT REACHED (10 / DAY). RE-READ THE WORKED EXAMPLE AND RETURN TOMORROW.
        </p>
      )}
    </div>
  )
}

// ── Main MasteryCheck component ───────────────────────────────────────────────

export interface MasteryCheckProps {
  formulaId: string
  questions: readonly ClientQuizQuestion[]
}

export function MasteryCheck({ formulaId, questions }: MasteryCheckProps) {
  const [state, dispatch] = useReducer(quizReducer, questions.length, createInitialQuizState)
  const [attemptGeneration, setAttemptGeneration] = useState(0)
  const [shuffledByQuestion, setShuffledByQuestion] = useState<(ShuffledMcqOption[] | null)[]>(() =>
    questions.map((q) => (q.type === 'mcq' ? unshuffledOptions(q.options) : null))
  )

  const numericInputRef = useRef<HTMLInputElement>(null)
  const quizStartedRef = useRef(false)

  // Shuffle MCQ options on client mount and on each retry (keeps SSR & hydration identical)
  useEffect(() => {
    setShuffledByQuestion(
      questions.map((q) => (q.type === 'mcq' ? shuffleMcqOptions(q.options) : null))
    )
  }, [formulaId, questions, attemptGeneration])

  const markQuizStarted = useCallback(() => {
    if (!quizStartedRef.current) {
      quizStartedRef.current = true
      trackQuizStart(formulaId, { questionCount: questions.length })
    }
  }, [formulaId, questions.length])

  const currentQ = questions[state.currentQuestion]
  const currentShuffled = shuffledByQuestion[state.currentQuestion] ?? null
  const currentAnswer = state.answers[state.currentQuestion] ?? null
  const currentNumericInput = state.numericInputs[state.currentQuestion] ?? ''

  const selectedOriginalIndex = currentAnswer?.type === 'mcq' ? currentAnswer.selectedIndex : null

  const canAdvance =
    currentAnswer !== null &&
    (currentAnswer.type !== 'numeric' || Number.isFinite(currentAnswer.value))

  const isFirstQuestion = state.currentQuestion === 0
  const isLastQuestion = state.currentQuestion === questions.length - 1
  const answeredCount = state.answers.filter((a) => a !== null).length

  const handleSelectMcq = useCallback(
    (originalIndex: number) => {
      markQuizStarted()
      dispatch({ type: 'SELECT_MCQ', index: originalIndex })
    },
    [markQuizStarted]
  )

  const handleNumericChange = useCallback(
    (value: string) => {
      markQuizStarted()
      dispatch({ type: 'SET_NUMERIC', value })
    },
    [markQuizStarted]
  )

  const handlePrev = useCallback(() => {
    dispatch({ type: 'PREV_QUESTION' })
  }, [])

  const handleNext = useCallback(() => {
    dispatch({ type: 'NEXT_QUESTION' })
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!state.answers.every(Boolean)) return
    dispatch({ type: 'SUBMIT_START' })

    try {
      const res = await fetch('/api/quiz/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formulaId, answers: state.answers }),
      })

      const json = (await res.json()) as QuizSubmitResponse & { error?: string }

      if (!res.ok) {
        dispatch({
          type: 'SUBMIT_ERROR',
          message:
            json.error ??
            `CHECK NOT GRADED (HTTP ${res.status}). RETRY SUBMISSION OR RELOAD THE PAGE.`,
          attemptsRemaining:
            typeof json.attemptsRemaining === 'number' ? json.attemptsRemaining : undefined,
        })
        return
      }

      trackQuizSubmit(formulaId, { score: json.score, passed: json.passed })
      notifyBadgesEarned(json.awardedBadges)
      dispatch({ type: 'SUBMIT_SUCCESS', response: json })
    } catch (err) {
      dispatch({
        type: 'SUBMIT_ERROR',
        message:
          err instanceof Error
            ? err.message
            : 'CHECK NOT GRADED. CHECK YOUR CONNECTION AND SUBMIT AGAIN.',
      })
    }
  }, [formulaId, state.answers])

  const handleRetry = useCallback(() => {
    quizStartedRef.current = false
    setAttemptGeneration((g) => g + 1)
    dispatch({ type: 'RETRY' })
  }, [])

  const [hintStep, setHintStep] = useState<0 | 1 | 2 | 3>(0)

  useEffect(() => {
    setHintStep(0)
  }, [state.currentQuestion])

  useEffect(() => {
    if (currentQ?.type === 'numeric' && state.phase === 'answering') {
      numericInputRef.current?.focus()
    }
  }, [currentQ?.type, state.currentQuestion, state.phase])

  if (state.phase === 'results' && state.submitResponse) {
    return (
      <ResultsPanel
        response={state.submitResponse}
        formulaId={formulaId}
        questions={questions}
        submittedAnswers={state.answers}
        onRetry={handleRetry}
        attemptsRemaining={state.attemptsRemaining}
      />
    )
  }

  if (state.phase === 'error') {
    const rateLimited = state.attemptsRemaining === 0
    return (
      <div className="space-y-4" data-testid="quiz-error">
        <div role="alert" className="space-y-2 rounded-none border-3 border-border bg-paper p-4">
          <span className="inline-block rounded-none border-2 border-border bg-red px-2 py-0.5 font-mono text-label font-bold uppercase text-on-red">
            {rateLimited ? 'DAILY LIMIT HIT' : 'CHECK NOT GRADED'}
          </span>
          <p className="font-serif text-prose text-ink">{state.errorMessage}</p>
        </div>
        {!rateLimited && (
          <Button variant="secondary" size="sm" onClick={handleRetry}>
            TRY AGAIN
          </Button>
        )}
      </div>
    )
  }

  if (!currentQ) return null

  return (
    <div className="space-y-6" data-testid="mastery-check">
      <QuizProgressBar
        current={state.currentQuestion}
        total={questions.length}
        answeredCount={answeredCount}
      />

      <div className="rounded-wobbly border-2 border-border bg-paper p-4 sm:p-6">
        <p className="mb-4 font-hand text-label font-bold uppercase text-ink">
          Q{state.currentQuestion + 1} · {currentQ.type.toUpperCase()}
        </p>

        {currentQ.type === 'mcq' && currentShuffled ? (
          <McqQuestion
            question={currentQ}
            shuffled={currentShuffled}
            selectedOriginalIndex={selectedOriginalIndex}
            onSelect={handleSelectMcq}
          />
        ) : currentQ.type === 'numeric' ? (
          <NumericQuestion
            question={currentQ}
            numericInput={currentNumericInput}
            onChange={handleNumericChange}
            inputRef={numericInputRef}
          />
        ) : null}

        {/* Progressive Hint Ladder (never reveals answer before server grading) */}
        <div className="mt-5 border-t-2 border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <DoodleLightbulb className="h-5 w-5 shrink-0" />
            <button
              type="button"
              onClick={() => setHintStep((prev) => (prev < 1 ? 1 : prev))}
              className="focus-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-wobbly-sm border-2 border-border bg-paper px-3 py-1.5 font-hand text-label font-bold text-ink"
            >
              HINT 1
            </button>
            <button
              type="button"
              onClick={() => setHintStep((prev) => (prev < 2 ? 2 : prev))}
              disabled={hintStep < 1}
              className="focus-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-wobbly-sm border-2 border-border bg-paper px-3 py-1.5 font-hand text-label font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              HINT 2
            </button>
            <button
              type="button"
              onClick={() => setHintStep(3)}
              disabled={hintStep < 2}
              className="focus-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-wobbly-sm border-2 border-border bg-paper px-3 py-1.5 font-hand text-label font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              SHOW EXPLANATION
            </button>
          </div>

          {hintStep >= 1 && (
            <p className="mt-3 font-hand text-base text-ink">
              <strong>Hint 1:</strong>{' '}
              {currentQ.type === 'numeric'
                ? 'Plug the numbers into block 02 (Equation) and check base/units.'
                : 'Check boundary cases (0, 1, or large inputs) against block 03 (What it means).'}
            </p>
          )}
          {hintStep >= 2 && (
            <p className="mt-1 font-hand text-base text-ink">
              <strong>Hint 2:</strong> Compare your reasoning with the worked example in block 05 or
              test it in the NumPy box above.
            </p>
          )}
          {hintStep >= 3 && (
            <p className="mt-1 font-hand text-base text-pencil">
              Full worked explanation unlocks right after you click SUBMIT CHECK (graded server-side
              so answers stay honest).
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {!isFirstQuestion && (
            <Button
              variant="secondary"
              size="sm"
              disabled={state.phase === 'submitting'}
              onClick={handlePrev}
            >
              ← PREVIOUS
            </Button>
          )}

          {!isLastQuestion ? (
            <Button variant="primary" size="sm" disabled={!canAdvance} onClick={handleNext}>
              NEXT QUESTION →
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              disabled={!canAdvance || state.phase === 'submitting'}
              onClick={() => void handleSubmit()}
            >
              {state.phase === 'submitting' ? 'GRADING…' : 'SUBMIT ANSWERS'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
