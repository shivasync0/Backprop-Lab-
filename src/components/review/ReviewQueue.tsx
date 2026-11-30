'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button, Tag } from '@/components/ui'
import { Input } from '@/components/ui/Input'
import { notifyBadgesEarned, type AwardedBadgePayload } from '@/lib/badges'
import {
  parseStrictFiniteNumber,
  shuffleMcqOptions,
  type ShuffledMcqOption,
} from '@/lib/quiz-questions'
import type { DueReviewItem } from '@/lib/server/reviews-service'
import { cn } from '@/lib/utils'
import { ReviewClosingFeedbackCard } from './ReviewClosingFeedbackCard'

export interface ReviewQueueProps {
  initialDue: readonly DueReviewItem[]
}

interface ReviewSubmitResponse {
  formulaId: string
  questionIndex: number
  passed: boolean
  correct: boolean
  explanation: string | null
  correctIndex?: number
  correctAnswer?: number
  intervalDays: number
  isDecayed: boolean
  nextReviewAt: string
  reviewCount: number
  awardedBadges?: AwardedBadgePayload[]
  error?: string
}

type SubmittedAnswer = { type: 'mcq'; selectedIndex: number } | { type: 'numeric'; value: number }

interface RowSubmissionState {
  selectedMcqIndex: number | null
  numericText: string
  submitting: boolean
  error: string | null
  result: ReviewSubmitResponse | null
}

function DueReviewRow({
  item,
  onCompleted,
  onDismiss,
}: {
  item: DueReviewItem
  onCompleted: () => void
  onDismiss: (formulaId: string) => void
}) {
  const [shuffledOptions, setShuffledOptions] = useState<ShuffledMcqOption[] | null>(() =>
    item.question.type === 'mcq'
      ? item.question.options.map((label, originalIndex) => ({ label, originalIndex }))
      : null
  )

  const [rowState, setRowState] = useState<RowSubmissionState>({
    selectedMcqIndex: null,
    numericText: '',
    submitting: false,
    error: null,
    result: null,
  })

  useEffect(() => {
    if (item.question.type === 'mcq') {
      setShuffledOptions(shuffleMcqOptions(item.question.options))
    }
  }, [item])

  const parsedNumeric = parseStrictFiniteNumber(rowState.numericText)
  const canSubmit =
    rowState.result === null &&
    !rowState.submitting &&
    (item.question.type === 'mcq' ? rowState.selectedMcqIndex !== null : parsedNumeric !== null)

  async function handleSubmit() {
    if (!canSubmit) return

    const answer: SubmittedAnswer =
      item.question.type === 'mcq'
        ? { type: 'mcq', selectedIndex: rowState.selectedMcqIndex! }
        : { type: 'numeric', value: parsedNumeric! }

    setRowState((prev) => ({ ...prev, submitting: true, error: null }))

    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formulaId: item.formulaId,
          questionIndex: item.questionIndex,
          answer,
        }),
      })

      const json = (await res.json()) as ReviewSubmitResponse & { error?: string }

      if (!res.ok) {
        setRowState((prev) => ({
          ...prev,
          submitting: false,
          error: json.error ?? `REVIEW NOT GRADED (HTTP ${res.status}). SUBMIT YOUR ANSWER AGAIN.`,
        }))
        return
      }

      setRowState((prev) => ({
        ...prev,
        submitting: false,
        result: json,
      }))

      notifyBadgesEarned(json.awardedBadges)

      window.dispatchEvent(
        new CustomEvent('backprop:formula-state', {
          detail: {
            formulaId: item.formulaId,
            state: 'MASTERED',
            decayed: json.isDecayed,
          },
        })
      )
      onCompleted()
    } catch (err) {
      setRowState((prev) => ({
        ...prev,
        submitting: false,
        error:
          err instanceof Error
            ? err.message
            : 'REVIEW NOT GRADED. CHECK YOUR CONNECTION AND SUBMIT AGAIN.',
      }))
    }
  }

  const overdueLabel = item.overdueDays > 0 ? `${item.overdueDays}D OVERDUE` : 'DUE NOW'

  return (
    <article
      data-testid="review-queue-row"
      data-formula-id={item.formulaId}
      className="space-y-4 rounded-wobbly border-2 border-l-4 border-red bg-paper p-4 shadow-hard sm:p-6"
    >
      {/* Row Metadata Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-3 border-border pb-3">
        <div className="space-y-1">
          <span className="block font-mono text-label font-bold uppercase text-ink">
            {String(item.sectionNumber).padStart(2, '0')} · {item.sectionTitle}
          </span>
          <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
            <Link
              href={`/learn/${item.section}/${item.formulaId}`}
              className="focus-ring underline-offset-4 hover:underline"
            >
              {item.title} →
            </Link>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tag variant="overdue">{overdueLabel}</Tag>
          <Tag variant="default">INTERVAL {item.reviewIntervalDays}D</Tag>
          {item.isDecayed && <Tag variant="overdue">DECAYED</Tag>}
        </div>
      </div>

      {/* 1-Question Review Quiz OR Post-Submission Outcome */}
      {rowState.result === null ? (
        <div className="space-y-4">
          <p className="font-mono text-label font-bold uppercase text-ink">
            1-QUESTION REVIEW CHECK ({item.question.type.toUpperCase()})
          </p>

          <p className="max-w-prose font-serif text-prose text-ink">{item.question.prompt}</p>

          {item.question.type === 'mcq' && shuffledOptions ? (
            <div
              className="space-y-2"
              role="radiogroup"
              aria-label={`Review options for ${item.title}`}
            >
              {shuffledOptions.map(({ label, originalIndex }, displayIdx) => {
                const isSelected = rowState.selectedMcqIndex === originalIndex
                return (
                  <div key={originalIndex}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-original-index={originalIndex}
                      onClick={() =>
                        setRowState((prev) => ({ ...prev, selectedMcqIndex: originalIndex }))
                      }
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
          ) : item.question.type === 'numeric' ? (
            <Input
              type="number"
              step="any"
              value={rowState.numericText}
              onChange={(e) => setRowState((prev) => ({ ...prev, numericText: e.target.value }))}
              label="YOUR ANSWER"
              hint={
                item.question.tolerance > 0
                  ? `ACCEPTED WITHIN ±${item.question.tolerance}`
                  : 'EXACT NUMERIC ANSWER REQUIRED'
              }
              aria-label={`Numeric review answer for ${item.title}`}
            />
          ) : null}

          {rowState.error && (
            <div
              role="alert"
              className="rounded-none border-3 border-border bg-red p-3 text-on-red"
            >
              <p className="font-mono text-label font-bold uppercase">{rowState.error}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              disabled={!canSubmit}
              onClick={() => void handleSubmit()}
            >
              {rowState.submitting ? 'GRADING…' : 'SUBMIT REVIEW'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4" data-testid="review-row-result">
          <div
            className={cn(
              'rounded-none border-3 border-border p-4',
              rowState.result.passed ? 'bg-green text-on-green' : 'bg-red text-on-red'
            )}
          >
            <p className="font-mono text-label font-bold uppercase">
              {rowState.result.passed
                ? `PASSED ✓ · NEXT REVIEW IN ${rowState.result.intervalDays} DAY${rowState.result.intervalDays === 1 ? '' : 'S'}`
                : 'DECAYED · RESET TO 1 DAY'}
            </p>
            <p className="mt-1 font-mono text-label uppercase">
              NEXT DUE:{' '}
              {new Date(rowState.result.nextReviewAt).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </p>
          </div>

          {!rowState.result.passed &&
            item.question.type === 'mcq' &&
            typeof rowState.result.correctIndex === 'number' && (
              <p className="font-mono text-label font-bold uppercase text-ink">
                CORRECT OPTION: {item.question.options[rowState.result.correctIndex]}
              </p>
            )}

          {!rowState.result.passed &&
            item.question.type === 'numeric' &&
            typeof rowState.result.correctAnswer === 'number' && (
              <p className="font-mono text-label font-bold uppercase text-ink">
                CORRECT VALUE: {rowState.result.correctAnswer}
              </p>
            )}

          {rowState.result.explanation && (
            <div className="border-l-4 border-border bg-paper pl-3">
              <p className="font-mono text-label font-bold uppercase text-ink">EXPLANATION</p>
              <p className="max-w-prose font-serif text-prose text-ink">
                {rowState.result.explanation}
              </p>
            </div>
          )}

          <Button variant="secondary" size="sm" onClick={() => onDismiss(item.formulaId)}>
            DISMISS FROM QUEUE
          </Button>
        </div>
      )}
    </article>
  )
}

/**
 * Interactive "Due for review" queue displaying red-bordered rows ordered by most overdue,
 * each containing a 1-question quiz drawn from that formula's 3 questions.
 */
export function ReviewQueue({ initialDue }: ReviewQueueProps) {
  const [items, setItems] = useState<readonly DueReviewItem[]>(initialDue)
  const [completedIds, setCompletedIds] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    setItems(initialDue)
    setCompletedIds(new Set())
  }, [initialDue])

  const activeRemainingCount = items.filter((item) => !completedIds.has(item.formulaId)).length

  function handleCompleted(formulaId: string) {
    setCompletedIds((prev) => {
      const next = new Set(prev)
      next.add(formulaId)
      const nextRemaining = items.filter((item) => !next.has(item.formulaId)).length
      window.dispatchEvent(
        new CustomEvent('backprop:reviews-changed', {
          detail: { remainingCount: nextRemaining },
        })
      )
      return next
    })
  }

  function handleDismiss(formulaId: string) {
    setItems((prev) => prev.filter((item) => item.formulaId !== formulaId))
  }

  return (
    <div data-testid="review-queue" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-3 border-border bg-paper p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tag variant={activeRemainingCount > 0 ? 'overdue' : 'mastered'}>
            {activeRemainingCount} DUE FOR REVIEW
          </Tag>
          <Tag variant="default">ORDERED BY MOST OVERDUE</Tag>
        </div>
        <span className="font-mono text-label font-bold uppercase text-ink">
          SCHEDULE: 1 → 3 → 7 → 21 DAYS
        </span>
      </div>

      {items.length === 0 ? (
        <div
          data-testid="review-queue-empty"
          className="space-y-4 rounded-none border-3 border-border bg-paper p-6"
        >
          <p className="font-mono text-label font-bold uppercase text-ink">
            NOTHING DUE FOR REVIEW
          </p>
          <p className="max-w-prose font-serif text-prose text-ink">
            Zero mastered formulas are scheduled right now. Pass a 3-question mastery check on any
            formula to start 1, 3, 7, and 21 day recall intervals.
          </p>
          <Link
            href="/learn"
            className="focus-ring transition-interact inline-flex min-h-[44px] items-center justify-center rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
          >
            BROWSE FORMULAS →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map((item) => (
            <DueReviewRow
              key={item.formulaId}
              item={item}
              onCompleted={() => handleCompleted(item.formulaId)}
              onDismiss={handleDismiss}
            />
          ))}
        </div>
      )}

      {activeRemainingCount === 0 && <ReviewClosingFeedbackCard />}
    </div>
  )
}
