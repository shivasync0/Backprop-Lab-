'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui'
import { feedbackSubmissionSchema, getViewportBucket } from '@/lib/feedback-schema'
import { cn } from '@/lib/utils'

export const REVIEW_CLOSING_DISMISSED_DATE_KEY = 'backprop_review_closing_feedback_date_v1'
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '0.1.0'

function getLocalTodayKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function wasShownToday(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(REVIEW_CLOSING_DISMISSED_DATE_KEY) === getLocalTodayKey()
  } catch {
    return false
  }
}

function markShownToday(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(REVIEW_CLOSING_DISMISSED_DATE_KEY, getLocalTodayKey())
  } catch {
    // Ignore storage errors
  }
}

export function ReviewClosingFeedbackCard() {
  const [visible, setVisible] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [sentence, setSentence] = useState('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)

  useEffect(() => {
    if (!wasShownToday()) {
      setVisible(true)
    }
  }, [])

  if (!visible) return null

  function handleDismiss() {
    markShownToday()
    setVisible(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorText(null)

    const payload = {
      rating,
      category: 'other' as const,
      message: sentence,
      email: '',
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/review',
      formulaId: null,
      source: 'review_complete' as const,
      appVersion: APP_VERSION,
      viewportBucket:
        typeof window !== 'undefined' ? getViewportBucket(window.innerWidth) : 'desktop',
      website,
    }

    const parsed = feedbackSubmissionSchema.safeParse(payload)
    if (!parsed.success) {
      setErrorText(parsed.error.issues[0]?.message ?? 'PICK A RATING OR ADD A SHORT NOTE.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setErrorText(json.error ?? 'COULD NOT SAVE FEEDBACK.')
        return
      }
      markShownToday()
      setSubmitted(true)
    } catch {
      setErrorText('NETWORK ERROR. TRY AGAIN LATER.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <aside
      aria-label="Quick review check-in"
      data-testid="review-closing-feedback-card"
      className="space-y-4 rounded-wobbly-sm border-2 border-border bg-paper p-4 shadow-hard-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-label font-bold uppercase text-pencil">
            QUICK CHECK-IN // ONCE PER DAY
          </span>
          <h3 className="font-display text-h3 tracking-heading text-ink">
            How was this review session?
          </h3>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          data-testid="dismiss-closing-feedback"
          className="focus-ring min-h-[44px] rounded-wobbly-sm border-2 border-border bg-paper px-3 font-hand text-label font-bold text-ink hover:bg-band hover:text-on-band"
        >
          NOT NOW
        </button>
      </div>

      {submitted ? (
        <div
          role="status"
          data-testid="closing-feedback-success"
          className="rounded-wobbly-sm border-2 border-border bg-green p-3 font-mono text-label font-bold uppercase text-on-green"
        >
          THANKS! SAVED FOR ADMIN REVIEW.
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <div className="hidden" aria-hidden="true">
            <input
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div role="radiogroup" aria-label="Session rating" className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((value) => {
              const selected = rating === value
              const inputId = `closing-rating-${value}`
              return (
                <label
                  key={value}
                  htmlFor={inputId}
                  className={cn(
                    'transition-interact focus-within:ring-2 focus-within:ring-blue focus-within:ring-offset-2 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-border px-3 py-2 font-mono text-label font-bold',
                    selected
                      ? 'bg-yellow text-on-yellow shadow-hard-sm'
                      : 'bg-paper text-ink hover:bg-band hover:text-on-band'
                  )}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name="closing-rating"
                    value={value}
                    checked={selected}
                    aria-label={`Rating, ${value} of 5`}
                    onChange={() => setRating(value)}
                    className="sr-only"
                  />
                  <span>{value}</span>
                </label>
              )
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label htmlFor="closing-feedback-sentence" className="sr-only">
              One optional sentence
            </label>
            <input
              id="closing-feedback-sentence"
              type="text"
              maxLength={1000}
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder="One optional sentence about this session..."
              className="focus-ring min-h-[44px] flex-1 rounded-wobbly-sm border-2 border-border bg-paper px-3 py-2 font-serif text-base text-ink placeholder:text-pencil"
            />
            <Button type="submit" variant="primary" size="sm" disabled={submitting}>
              {submitting ? 'SENDING...' : 'SEND'}
            </Button>
          </div>

          {errorText && (
            <p role="alert" className="font-mono text-xs font-bold uppercase text-red">
              {errorText}
            </p>
          )}

          <p className="font-serif text-xs text-pencil">
            Anonymous unless signed in.{' '}
            <Link
              href="/privacy"
              className="focus-ring font-hand font-bold text-ink underline underline-offset-4"
            >
              Privacy Policy
            </Link>
          </p>
        </form>
      )}
    </aside>
  )
}
