'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  COMMUNITY_PULSE_ANIMATION_DURATION_MS,
  COMMUNITY_PULSE_MIN_LEARNERS,
  COMMUNITY_PULSE_POLL_INTERVAL_MS,
  formatCompactCount,
  shouldShowCompactCount,
  type CommunityStatsResponse,
} from '@/lib/community-pulse'
import { cn } from '@/lib/utils'

export interface CommunityPulseProps {
  initialData?: CommunityStatsResponse
  className?: string
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function CommunityPulse({ initialData, className }: CommunityPulseProps) {
  const [data, setData] = useState<CommunityStatsResponse | null>(initialData ?? null)
  const [loading, setLoading] = useState(!initialData)
  const [open, setOpen] = useState(false)
  const [displayTotal, setDisplayTotal] = useState<number>(
    initialData && initialData.available ? initialData.learners_total : 0
  )

  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const hasAnimatedFirstLoadRef = useRef(Boolean(initialData && initialData.available))

  useEffect(() => {
    if (initialData) return

    let active = true

    async function fetchStats() {
      if (typeof fetch !== 'function') {
        if (active) {
          setData({ available: false })
          setLoading(false)
        }
        return
      }

      try {
        const res = await fetch('/api/community-stats')
        if (!res.ok) {
          if (active) {
            setData({ available: false })
            setLoading(false)
          }
          return
        }
        const json = (await res.json()) as CommunityStatsResponse
        if (!active) return
        setData(json)
        setLoading(false)
      } catch {
        if (active) {
          setData({ available: false })
          setLoading(false)
        }
      }
    }

    void fetchStats()
    const timer = window.setInterval(() => {
      void fetchStats()
    }, COMMUNITY_PULSE_POLL_INTERVAL_MS)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [initialData])

  useEffect(() => {
    if (!data || !data.available) return

    const target = data.learners_total

    if (hasAnimatedFirstLoadRef.current || prefersReducedMotion() || target <= 0) {
      hasAnimatedFirstLoadRef.current = true
      setDisplayTotal(target)
      return
    }

    hasAnimatedFirstLoadRef.current = true
    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(1, elapsed / COMMUNITY_PULSE_ANIMATION_DURATION_MS)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayTotal(Math.round(target * eased))
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        setDisplayTotal(target)
      }
    }

    frameId = window.requestAnimationFrame(tick)
    return () => {
      if (frameId) {
        window.cancelAnimationFrame(frameId)
      }
    }
  }, [data])

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [open])

  if (loading) {
    return (
      <div
        data-testid="community-pulse-skeleton"
        aria-label="Loading community pulse"
        className={cn(
          'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-wobbly-sm border-2 border-on-band/40 bg-band px-2',
          className
        )}
      >
        <span className="h-4 w-6 animate-pulse rounded-wobbly-sm bg-on-band/25" />
      </div>
    )
  }

  if (!data || !data.available) {
    return null
  }

  const showCount = shouldShowCompactCount(data.learners_total)
  const compactCount = formatCompactCount(displayTotal)
  const ariaLabel = showCount
    ? `Community pulse: ${data.learners_total} learners`
    : `Community pulse: ${data.learners_total} learners — be one of the first learners`

  return (
    <div ref={containerRef} className={cn('relative inline-flex items-center', className)}>
      <button
        ref={buttonRef}
        type="button"
        data-testid="community-pulse-button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="focus-ring transition-interact relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-wobbly-sm border-2 border-on-band bg-band px-2 py-1 font-hand text-label font-bold text-on-band hover:bg-on-band hover:text-band"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>

        {showCount ? (
          <span data-testid="community-pulse-count" className="font-mono text-xs font-bold">
            {compactCount}
          </span>
        ) : (
          <span
            data-testid="community-pulse-dot"
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-yellow"
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Community pulse"
          data-testid="community-pulse-popover"
          className="fixed inset-x-3 bottom-16 z-50 rounded-wobbly-sm border-2 border-border bg-paper p-4 text-ink shadow-hard sm:absolute sm:bottom-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-border pb-2">
            <span className="font-display text-base font-bold uppercase tracking-heading text-ink">
              COMMUNITY PULSE
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                buttonRef.current?.focus()
              }}
              aria-label="Close community pulse"
              className="focus-ring inline-flex min-h-[32px] items-center rounded-wobbly-sm border-2 border-border bg-paper px-2 font-hand text-caption font-bold text-ink hover:bg-yellow hover:text-on-yellow"
            >
              CLOSE
            </button>
          </div>

          {!showCount && (
            <p
              data-testid="community-pulse-early-label"
              className="mt-3 inline-block rounded-wobbly-sm border-2 border-border bg-yellow px-2 py-0.5 font-hand text-caption font-bold text-on-yellow"
            >
              BE ONE OF THE FIRST LEARNERS
            </p>
          )}

          <dl className="mt-3 grid grid-cols-1 gap-2">
            <div className="flex items-baseline justify-between gap-3 border-b border-border/30 pb-1.5">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                LEARNERS ALL TIME
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.learners_total.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-border/30 pb-1.5">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                LEARNERS THIS WEEK
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.learners_7d.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 pb-1">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                FORMULAS MASTERED
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.formulas_mastered_total.toLocaleString()}
              </dd>
            </div>
          </dl>

          <p className="mt-3 font-serif text-xs leading-relaxed text-muted">
            Counts are anonymous and updated every few minutes.
          </p>

          <div className="mt-2">
            <Link
              href="/privacy"
              onClick={() => setOpen(false)}
              className="focus-ring font-hand text-caption font-bold text-blue underline underline-offset-4"
            >
              Privacy &amp; data policy →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
