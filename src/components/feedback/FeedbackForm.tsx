'use client'

import { useState, type FormEvent } from 'react'
import { Button, Input, Tag } from '@/components/ui'
import { cn } from '@/lib/utils'

type FeedbackCategory = 'bug' | 'content' | 'feature' | 'other'

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: 'bug', label: 'BUG' },
  { id: 'content', label: 'FORMULA / MATH' },
  { id: 'feature', label: 'FEATURE' },
  { id: 'other', label: 'OTHER' },
]

export function FeedbackForm() {
  const [category, setCategory] = useState<FeedbackCategory>('bug')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setStatusMessage(null)

    if (message.trim().length < 5) {
      setStatusMessage({
        type: 'error',
        text: 'WRITE AT LEAST 5 CHARACTERS BEFORE SENDING.',
      })
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          category,
          email: email.trim() || undefined,
          message: message.trim(),
          pagePath: typeof window !== 'undefined' ? window.location.pathname : '/feedback',
        }),
      })

      const json = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: json.error ?? 'FAILED TO SAVE FEEDBACK. TRY AGAIN.',
        })
        return
      }

      setMessage('')
      setStatusMessage({
        type: 'success',
        text: json.message ?? 'FEEDBACK LOGGED. ADMIN ONLY.',
      })
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'NETWORK ERROR. CHECK YOUR CONNECTION AND RETRY.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="feedback-form"
      className="space-y-6 rounded-none border-3 border-border bg-paper p-4 shadow-hard sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-3 border-border pb-4">
        <div>
          <span className="font-mono text-label font-bold uppercase text-ink">
            ADMIN-ONLY INBOX // RLS LOCKED
          </span>
          <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
            REPORT AN ISSUE OR SUGGESTION
          </h2>
        </div>
        <Tag variant="read">ADMIN READ-ONLY</Tag>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-mono text-label font-bold uppercase text-ink">CATEGORY</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((item) => {
            const active = category === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item.id)}
                className={cn(
                  'transition-interact focus-ring min-h-[44px] min-w-[44px] cursor-pointer rounded-none border-3 border-border px-3 py-2 font-mono text-label font-bold uppercase',
                  active
                    ? 'bg-yellow text-on-yellow shadow-hard-sm'
                    : 'bg-paper text-ink hover:translate-x-[2px] hover:translate-y-[2px]'
                )}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <Input
        id="feedback-email"
        name="email"
        type="email"
        label="REPLY EMAIL (OPTIONAL)"
        placeholder="you@domain.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint="ONLY VISIBLE TO SITE ADMINS. LEAVE BLANK FOR ANONYMOUS."
      />

      <div className="space-y-2">
        <label
          htmlFor="feedback-message"
          className="block font-mono text-label font-bold uppercase text-ink"
        >
          MESSAGE
        </label>
        <textarea
          id="feedback-message"
          name="message"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Broken derivation, unclear quiz distractor, or missing formula..."
          className="focus-ring placeholder:text-ink/50 w-full rounded-none border-3 border-border bg-paper p-3 font-serif text-prose text-ink"
        />
        <p className="font-mono text-label uppercase text-ink">
          {message.trim().length} / 2000 CHARACTERS
        </p>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          data-testid="feedback-status"
          className={cn(
            'rounded-none border-3 border-border p-3 font-mono text-label font-bold uppercase',
            statusMessage.type === 'error' ? 'bg-red text-on-red' : 'bg-green text-on-green'
          )}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-label uppercase text-ink">
          STORED IN PUBLIC.FEEDBACK. ZERO PUBLIC READ ACCESS.
        </p>
        <Button type="submit" variant="primary" size="md" disabled={submitting}>
          {submitting ? 'SENDING...' : 'SEND FEEDBACK →'}
        </Button>
      </div>
    </form>
  )
}
