'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Tag } from '@/components/ui'
import { ALL_FEEDBACK_CATEGORIES, FEEDBACK_SOURCES } from '@/lib/feedback-schema'
import { cn } from '@/lib/utils'

interface FeedbackRow {
  id: number
  user_id: string | null
  email: string | null
  rating: number | null
  category: string
  message: string
  page_path: string | null
  formula_id: string | null
  source: string
  app_version: string | null
  viewport_bucket: string | null
  handled_at: string | null
  created_at: string
}

interface FeedbackSummary {
  averageRating30d: number | null
  ratingsCount30d: number
  countsByCategory: Record<string, number>
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function AdminFeedbackInbox({ autoLoad = false }: { autoLoad?: boolean }) {
  const [items, setItems] = useState<FeedbackRow[]>([])
  const [summary, setSummary] = useState<FeedbackSummary | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [ratingFilter, setRatingFilter] = useState<string>('all')
  const [sourceFilter, setSourceFilter] = useState<string>('all')

  const loadFeedback = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      const json = (await res.json()) as {
        items?: FeedbackRow[]
        summary?: FeedbackSummary
        error?: string
      }
      if (!res.ok) {
        setError(json.error ?? 'FAILED TO LOAD FEEDBACK.')
        return
      }
      setItems(json.items ?? [])
      setSummary(json.summary ?? null)
      setLoaded(true)
    } catch {
      setError('NETWORK ERROR LOADING FEEDBACK.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad && !loaded && !loading) {
      void loadFeedback()
    }
  }, [autoLoad, loaded, loading, loadFeedback])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (ratingFilter !== 'all' && String(item.rating ?? '') !== ratingFilter) return false
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false
      return true
    })
  }, [items, categoryFilter, ratingFilter, sourceFilter])

  async function handleToggleHandled(item: FeedbackRow) {
    setBusyId(item.id)
    setError(null)
    const nextHandled = !item.handled_at
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ id: item.id, handled: nextHandled }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        handled_at?: string | null
        error?: string
      }
      if (!res.ok) {
        setError(json.error ?? 'FAILED TO UPDATE HANDLED STATE.')
        return
      }
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, handled_at: json.handled_at ?? null } : row
        )
      )
    } catch {
      setError('NETWORK ERROR UPDATING FEEDBACK STATUS.')
    } finally {
      setBusyId(null)
    }
  }

  function handleExportCsv() {
    const header = [
      'id',
      'created_at',
      'rating',
      'category',
      'source',
      'page_path',
      'formula_id',
      'viewport_bucket',
      'app_version',
      'email',
      'handled_at',
      'message',
    ].join(',')

    const rows = filteredItems.map((row) =>
      [
        row.id,
        row.created_at,
        row.rating,
        row.category,
        row.source,
        row.page_path,
        row.formula_id,
        row.viewport_bucket,
        row.app_version,
        row.email,
        row.handled_at,
        row.message,
      ]
        .map(escapeCsvCell)
        .join(',')
    )

    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'backprop-feedback-export.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <section
      aria-label="Admin feedback inbox"
      data-testid="admin-feedback-inbox"
      className="space-y-5 border-t-3 border-border p-4 sm:p-6 lg:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-label font-bold uppercase text-ink">
            ADMIN-ONLY // PUBLIC.FEEDBACK
          </span>
          <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
            LEARNER FEEDBACK INBOX
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadFeedback()}
            disabled={loading}
          >
            {loading ? 'LOADING...' : loaded ? 'REFRESH FEEDBACK' : 'LOAD FEEDBACK'}
          </Button>
          {filteredItems.length > 0 && (
            <Button variant="primary" size="sm" onClick={handleExportCsv}>
              EXPORT CSV
            </Button>
          )}
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 gap-3 border-3 border-border bg-paper p-4 md:grid-cols-2">
          <div>
            <span className="block font-mono text-label font-bold uppercase text-pencil">
              30-DAY AVERAGE RATING
            </span>
            <p className="mt-1 font-mono text-h3 font-bold text-ink">
              {summary.averageRating30d !== null
                ? `${summary.averageRating30d.toFixed(2)} / 5 (${summary.ratingsCount30d} ratings)`
                : 'NO RATINGS IN LAST 30 DAYS'}
            </p>
          </div>
          <div>
            <span className="block font-mono text-label font-bold uppercase text-pencil">
              COUNT BY CATEGORY
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {Object.entries(summary.countsByCategory)
                .filter(([, count]) => count > 0)
                .map(([cat, count]) => (
                  <Tag key={cat} variant="default">
                    {cat.toUpperCase()}: {count}
                  </Tag>
                ))}
            </div>
          </div>
        </div>
      )}

      {loaded && items.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 border-3 border-border bg-paper p-3">
          <label className="space-y-1">
            <span className="block font-mono text-label font-bold uppercase text-ink">
              CATEGORY
            </span>
            <select
              aria-label="Filter feedback by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="focus-ring min-h-[44px] rounded-none border-2 border-border bg-paper px-2.5 py-1.5 font-mono text-label uppercase text-ink"
            >
              <option value="all">ALL</option>
              {ALL_FEEDBACK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-label font-bold uppercase text-ink">RATING</span>
            <select
              aria-label="Filter feedback by rating"
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="focus-ring min-h-[44px] rounded-none border-2 border-border bg-paper px-2.5 py-1.5 font-mono text-label uppercase text-ink"
            >
              <option value="all">ALL</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={String(r)}>
                  {r} / 5
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-label font-bold uppercase text-ink">SOURCE</span>
            <select
              aria-label="Filter feedback by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="focus-ring min-h-[44px] rounded-none border-2 border-border bg-paper px-2.5 py-1.5 font-mono text-label uppercase text-ink"
            >
              <option value="all">ALL</option>
              {FEEDBACK_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
        >
          {error}
        </div>
      )}

      {loaded && filteredItems.length === 0 && (
        <p className="rounded-none border-3 border-border bg-paper p-4 font-mono text-label font-bold uppercase text-ink">
          ZERO MATCHING FEEDBACK MESSAGES.
        </p>
      )}

      {filteredItems.length > 0 && (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              data-testid={`admin-feedback-item-${item.id}`}
              className={cn(
                'space-y-2 rounded-none border-3 border-border bg-paper p-4',
                item.handled_at && 'opacity-75'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag variant="read">{item.category.toUpperCase()}</Tag>
                  {typeof item.rating === 'number' && (
                    <Tag variant="practiced">{item.rating}/5</Tag>
                  )}
                  <Tag variant="default">{item.source.toUpperCase()}</Tag>
                  {item.handled_at && <Tag variant="mastered">HANDLED</Tag>}
                  <span className="font-mono text-label font-bold text-ink">
                    {item.email ?? 'ANONYMOUS'}
                  </span>
                  {item.page_path && (
                    <span className="font-mono text-label text-pencil">{item.page_path}</span>
                  )}
                  {item.formula_id && (
                    <span className="font-mono text-label text-pencil">
                      [{item.formula_id}]
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-label text-pencil">
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => void handleToggleHandled(item)}
                  >
                    {item.handled_at ? 'REOPEN' : 'MARK AS HANDLED'}
                  </Button>
                </div>
              </div>

              {item.message && (
                <p className="max-w-prose font-serif text-prose text-ink">{item.message}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
