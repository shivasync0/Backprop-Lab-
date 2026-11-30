'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input } from '@/components/ui'
import {
  FEEDBACK_CATEGORIES,
  feedbackSubmissionSchema,
  getViewportBucket,
  type FeedbackCategory,
} from '@/lib/feedback-schema'
import { cn } from '@/lib/utils'

export const REVIEW_FEEDBACK_DRAFT_KEY = 'backprop_review_feedback_draft_v1'
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '0.1.0'

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: 'BUG',
  idea: 'IDEA',
  confusing: 'CONFUSING',
  content: 'CONTENT',
  praise: 'PRAISE',
  other: 'OTHER',
}

interface DraftState {
  rating: number | null
  category: FeedbackCategory
  message: string
  email: string
}

function detectFormulaIdFromContext(): string | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const fromQuery = params.get('formula')?.trim()
  if (fromQuery) return fromQuery

  if (document.referrer) {
    try {
      const refUrl = new URL(document.referrer)
      const match = refUrl.pathname.match(/^\/learn\/[^/]+\/([^/]+)$/)
      if (match?.[1]) return match[1]
    } catch {
      // Ignore malformed referrer
    }
  }
  return null
}

function loadDraft(): DraftState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(REVIEW_FEEDBACK_DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DraftState>
    return {
      rating:
        typeof parsed.rating === 'number' && parsed.rating >= 1 && parsed.rating <= 5
          ? parsed.rating
          : null,
      category:
        typeof parsed.category === 'string' &&
        (FEEDBACK_CATEGORIES as readonly string[]).includes(parsed.category)
          ? (parsed.category as FeedbackCategory)
          : 'other',
      message: typeof parsed.message === 'string' ? parsed.message.slice(0, 1000) : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
    }
  } catch {
    return null
  }
}

function saveDraft(draft: DraftState): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(REVIEW_FEEDBACK_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // Ignore storage errors
  }
}

function clearDraft(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(REVIEW_FEEDBACK_DRAFT_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function ReviewFeedbackSection() {
  const [rating, setRating] = useState<number | null>(null)
  const [category, setCategory] = useState<FeedbackCategory>('other')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [hydrated, setHydrated] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)

  useEffect(() => {
    const draft = loadDraft()
    if (draft) {
      setRating(draft.rating)
      setCategory(draft.category)
      setMessage(draft.message)
      setEmail(draft.email)
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    saveDraft({ rating, category, message, email })
  }, [hydrated, rating, category, message, email])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorText(null)
    setSubmitted(false)

    const payload = {
      rating,
      category,
      message,
      email,
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/review',
      formulaId: detectFormulaIdFromContext(),
      source: 'review_page' as const,
      appVersion: APP_VERSION,
      viewportBucket:
        typeof window !== 'undefined' ? getViewportBucket(window.innerWidth) : 'desktop',
      website,
    }

    const parsed = feedbackSubmissionSchema.safeParse(payload)
    if (!parsed.success) {
      setErrorText(parsed.error.issues[0]?.message ?? 'PLEASE CHECK YOUR FEEDBACK INPUT.')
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
        setErrorText(json.error ?? 'COULD NOT SEND FEEDBACK. PLEASE TRY AGAIN.')
        return
      }

      setRating(null)
      setCategory('other')
      setMessage('')
      setEmail('')
      setWebsite('')
      clearDraft()
      setSubmitted(true)
    } catch {
      setErrorText('NETWORK ERROR. CHECK YOUR CONNECTION AND RETRY.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="review-feedback-form"
      className="space-y-6 rounded-wobbly-sm border-2 border-border bg-paper p-4 shadow-hard sm:p-6"
    >
      <div className="space-y-1 border-b-2 border-border pb-4">
        <span className="font-mono text-label font-bold uppercase text-pencil">
          REVIEW EXPERIENCE // ADMIN-ONLY INBOX
        </span>
        <h2 className="font-display text-h2 tracking-heading text-ink">
          How is Backprop Lab working for you?
        </h2>
      </div>

      {/* Hidden honeypot field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="review-feedback-website">Website</label>
        <input
          id="review-feedback-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {/* 1 to 5 Rating Radio Group */}
      <fieldset className="space-y-2">
        <legend className="font-hand text-label font-bold uppercase text-ink">
          RATING (1 TO 5)
        </legend>
        <div role="radiogroup" aria-label="Rating" className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((value) => {
            const selected = rating === value
            const inputId = `review-rating-${value}`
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
                  name="review-rating"
                  value={value}
                  checked={selected}
                  aria-label={`Rating, ${value} of 5`}
                  onChange={() => {
                    setRating(value)
                    setSubmitted(false)
                  }}
                  className="sr-only"
                />
                <span>{value}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {/* Category Chips */}
      <fieldset className="space-y-2">
        <legend className="font-hand text-label font-bold uppercase text-ink">CATEGORY</legend>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_CATEGORIES.map((item) => {
            const active = category === item
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCategory(item)
                  setSubmitted(false)
                }}
                className={cn(
                  'transition-interact focus-ring min-h-[44px] min-w-[44px] cursor-pointer rounded-wobbly-sm border-2 border-border px-3 py-2 font-hand text-label font-bold uppercase',
                  active
                    ? 'bg-yellow text-on-yellow shadow-hard-sm'
                    : 'bg-paper text-ink hover:bg-band hover:text-on-band'
                )}
              >
                {CATEGORY_LABELS[item]}
              </button>
            )
          })}
        </div>
      </fieldset>

      {/* Message Textarea (max 1000 chars, live counter) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor="review-feedback-message"
            className="font-hand text-label font-bold uppercase text-ink"
          >
            MESSAGE {rating ? '(OPTIONAL WITH RATING)' : '(REQUIRED)'}
          </label>
          <span
            data-testid="review-feedback-char-count"
            className="font-mono text-xs text-pencil"
          >
            {message.length} / 1000
          </span>
        </div>
        <textarea
          id="review-feedback-message"
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value)
            setSubmitted(false)
          }}
          placeholder="Tell us what helped, what felt confusing, or what broke during your review..."
          aria-describedby="review-feedback-message-hint"
          className="focus-ring w-full rounded-wobbly-sm border-2 border-border bg-paper p-3 font-serif text-prose text-ink placeholder:text-pencil"
        />
        <p id="review-feedback-message-hint" className="font-serif text-xs text-pencil">
          Up to 1000 characters. Write at least 5 characters unless you picked a 1–5 rating.
        </p>
      </div>

      {/* Optional Reply Email */}
      <Input
        id="review-feedback-email"
        type="email"
        label="Only if you want a reply"
        placeholder="you@domain.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint="Optional. Stored only in the admin-only feedback inbox if you enter one."
      />

      {errorText && (
        <div
          role="alert"
          data-testid="review-feedback-error"
          className="rounded-wobbly-sm border-2 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
        >
          {errorText}
        </div>
      )}

      {submitted && (
        <div
          role="status"
          data-testid="review-feedback-success"
          className="rounded-wobbly-sm border-2 border-border bg-green p-3 font-mono text-label font-bold uppercase text-on-green"
        >
          THANK YOU! YOUR FEEDBACK WAS RECEIVED.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'SENDING...' : 'SEND FEEDBACK'}
        </Button>

        <p className="font-serif text-xs text-pencil">
          Visible only to site admins.{' '}
          <Link
            href="/privacy"
            className="focus-ring font-hand font-bold text-ink underline underline-offset-4"
          >
            Privacy Policy
          </Link>
        </p>
      </div>
    </form>
  )
}
