'use client'

import { useState } from 'react'
import { Button, Tag } from '@/components/ui'

interface FeedbackRow {
  id: number
  user_id: string | null
  email: string | null
  category: string
  message: string
  page_path: string | null
  created_at: string
}

export function AdminFeedbackInbox() {
  const [items, setItems] = useState<FeedbackRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function loadFeedback() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'GET',
        credentials: 'same-origin',
      })
      const json = (await res.json()) as { items?: FeedbackRow[]; error?: string }
      if (!res.ok) {
        setError(json.error ?? 'FAILED TO LOAD FEEDBACK.')
        return
      }
      setItems(json.items ?? [])
      setLoaded(true)
    } catch {
      setError('NETWORK ERROR LOADING FEEDBACK.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      aria-label="Admin feedback inbox"
      data-testid="admin-feedback-inbox"
      className="border-t-3 border-border p-4 sm:p-6 lg:p-8"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-label font-bold uppercase text-ink">
            ADMIN-ONLY // PUBLIC.FEEDBACK
          </span>
          <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
            LEARNER FEEDBACK INBOX
          </h2>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadFeedback()}
          disabled={loading}
        >
          {loading ? 'LOADING...' : loaded ? 'REFRESH FEEDBACK' : 'LOAD FEEDBACK'}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
        >
          {error}
        </div>
      )}

      {loaded && items.length === 0 && (
        <p className="rounded-none border-3 border-border bg-paper p-4 font-mono text-label font-bold uppercase text-ink">
          ZERO FEEDBACK MESSAGES YET.
        </p>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="space-y-2 rounded-none border-3 border-border bg-paper p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag variant="read">{item.category.toUpperCase()}</Tag>
                  <span className="font-mono text-label font-bold uppercase text-ink">
                    {item.email ?? 'ANONYMOUS'}
                  </span>
                  {item.page_path && (
                    <span className="font-mono text-label uppercase text-ink">
                      {item.page_path}
                    </span>
                  )}
                </div>
                <time
                  dateTime={item.created_at}
                  className="font-mono text-label uppercase text-ink"
                >
                  {item.created_at.slice(0, 16).replace('T', ' ')} UTC
                </time>
              </div>
              <p className="max-w-prose font-serif text-prose text-ink">{item.message}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
