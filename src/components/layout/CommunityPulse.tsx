'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePresence } from '@/lib/client/usePresence'
import {
  COMMUNITY_PULSE_ANIMATION_DURATION_MS,
  EYE_LIVE_POLL_INTERVAL_MS,
  formatCompactCount,
  selectEyeHeaderMetric,
  type CommunityLiveResponse,
} from '@/lib/community-pulse'
import { cn } from '@/lib/utils'

const OPT_OUT_STORAGE_KEY = 'backprop:live-opt-out'

export interface CommunityPulseProps {
  initialData?: CommunityLiveResponse
  className?: string
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readOptOutPref(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(OPT_OUT_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function writeOptOutPref(value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OPT_OUT_STORAGE_KEY, value ? 'true' : 'false')
  } catch {
    // Ignore storage errors
  }
}

export function CommunityPulse({ initialData, className }: CommunityPulseProps) {
  const [data, setData] = useState<CommunityLiveResponse | null>(initialData ?? null)
  const [loading, setLoading] = useState(!initialData)
  const [open, setOpen] = useState(false)
  const [optedOut, setOptedOut] = useState(false)
  const [optOutBusy, setOptOutBusy] = useState(false)
  const [blinking, setBlinking] = useState(false)
  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  const initialMetric = initialData ? selectEyeHeaderMetric(initialData) : null
  const [displayCount, setDisplayCount] = useState<number>(initialMetric?.value ?? 0)

  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const hasAnimatedFirstLoadRef = useRef(Boolean(initialData && initialData.available))

  useEffect(() => {
    setOptedOut(readOptOutPref())
  }, [])

  usePresence({ optedOut, enabled: !initialData })

  useEffect(() => {
    if (initialData) return

    let active = true

    async function fetchLive() {
      if (typeof fetch !== 'function') {
        if (active) {
          setData({ available: false })
          setLoading(false)
        }
        return
      }

      try {
        const res = await fetch('/api/community-live')
        if (!res.ok) {
          if (active) {
            setData({ available: false })
            setLoading(false)
          }
          return
        }
        const json = (await res.json()) as CommunityLiveResponse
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

    void fetchLive()

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' || open) {
        void fetchLive()
      }
    }, EYE_LIVE_POLL_INTERVAL_MS)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [initialData, open])

  // First-load count-up over 600ms (disabled under prefers-reduced-motion; never on subsequent polls)
  useEffect(() => {
    if (!data || !data.available) return

    const selection = selectEyeHeaderMetric(data)
    const target = selection.value ?? 0

    if (hasAnimatedFirstLoadRef.current || prefersReducedMotion() || target <= 0) {
      hasAnimatedFirstLoadRef.current = true
      setDisplayCount(target)
      return
    }

    hasAnimatedFirstLoadRef.current = true
    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(1, elapsed / COMMUNITY_PULSE_ANIMATION_DURATION_MS)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayCount(Math.round(target * eased))
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        setDisplayCount(target)
      }
    }

    frameId = window.requestAnimationFrame(tick)
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  }, [data])

  // Subtle pupil drift toward pointer & natural blink every ~7s (disabled under reduced motion)
  useEffect(() => {
    if (prefersReducedMotion()) return

    function handlePointerMove(event: PointerEvent) {
      if (!buttonRef.current) return
      const rect = buttonRef.current.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = event.clientX - cx
      const dy = event.clientY - cy
      const dist = Math.hypot(dx, dy) || 1
      const maxDrift = 2
      setPupilOffset({
        x: Math.round(((dx / dist) * Math.min(maxDrift, dist / 40)) * 10) / 10,
        y: Math.round(((dy / dist) * Math.min(maxDrift, dist / 40)) * 10) / 10,
      })
    }

    let blinkTimeout: number | null = null
    const blinkInterval = window.setInterval(() => {
      setBlinking(true)
      blinkTimeout = window.setTimeout(() => setBlinking(false), 150)
    }, 7000)

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.clearInterval(blinkInterval)
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout)
    }
  }, [])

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

  async function handleToggleOptOut(nextOptedOut: boolean) {
    setOptedOut(nextOptedOut)
    writeOptOutPref(nextOptedOut)
    setOptOutBusy(true)
    try {
      await fetch('/api/presence/opt-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ countMeInLive: !nextOptedOut }),
      })
    } catch {
      // Fail silently
    } finally {
      setOptOutBusy(false)
    }
  }

  if (loading) {
    return (
      <div
        data-testid="community-pulse-skeleton"
        aria-label="Loading learning eye"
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

  const metric = selectEyeHeaderMetric(data)
  const compactCount = metric.value !== null ? formatCompactCount(displayCount) : null

  const ariaLabel =
    metric.kind === 'active_now'
      ? `Learning now: ${data.active_now} learners active`
      : metric.kind === 'learners_today'
        ? `Learning today: ${data.learners_today} learners today`
        : 'Learning now: be one of the first learners today'

  const hourlyBars =
    Array.isArray(data.learners_by_hour) && data.learners_by_hour.length === 24
      ? data.learners_by_hour
      : Array.from({ length: 24 }, () => 0)
  const maxBar = Math.max(1, ...hourlyBars)
  const peakHourCount = Math.max(0, ...hourlyBars)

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
          data-testid="community-pulse-eye-icon"
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={cn(
            'h-5 w-5 shrink-0 transition-transform duration-150 motion-reduce:transition-none',
            blinking && 'scale-y-[0.15] motion-reduce:scale-y-100'
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2.5 12C5 7.2 8.3 5 12 5s7 2.2 9.5 7c-2.5 4.8-5.8 7-9.5 7s-7-2.2-9.5-7Z" />
          <circle cx={12 + pupilOffset.x} cy={12 + pupilOffset.y} r="3" fill="currentColor" />
        </svg>

        {compactCount !== null && (
          <span data-testid="community-pulse-count" className="font-mono text-xs font-bold">
            {compactCount}
          </span>
        )}

        {metric.showLiveDot && (
          <span
            data-testid="community-pulse-live-dot"
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-green"
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Who's learning"
          data-testid="community-pulse-popover"
          className="fixed inset-x-3 bottom-16 z-50 rounded-wobbly-sm border-2 border-border bg-paper p-4 text-ink shadow-hard sm:absolute sm:bottom-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-border pb-2">
            <span className="font-display text-base font-bold uppercase tracking-heading text-ink">
              WHO&apos;S LEARNING
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                buttonRef.current?.focus()
              }}
              aria-label="Close who's learning"
              className="focus-ring inline-flex min-h-[32px] items-center rounded-wobbly-sm border-2 border-border bg-paper px-2 font-hand text-caption font-bold text-ink hover:bg-band hover:text-on-band"
            >
              CLOSE
            </button>
          </div>

          {metric.belowThreshold && (
            <div
              data-testid="community-pulse-early-state"
              className="mt-3 space-y-2 rounded-wobbly-sm border-2 border-border bg-yellow p-3 text-on-yellow"
            >
              <p className="font-hand text-caption font-bold uppercase">
                Be one of the first learners today
              </p>
              <Link
                href="/dashboard#continue-slab"
                onClick={() => setOpen(false)}
                className="focus-ring inline-flex min-h-[36px] items-center rounded-wobbly-sm border-2 border-border bg-paper px-2.5 py-1 font-hand text-caption font-bold text-ink underline underline-offset-4"
              >
                Continue where you left off →
              </Link>
            </div>
          )}

          <dl className="mt-3 grid grid-cols-1 gap-1.5">
            <div className="flex items-baseline justify-between gap-3 border-b border-border/30 pb-1">
              <dt className="font-hand text-caption font-bold uppercase text-muted">ACTIVE NOW</dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.active_now.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-border/30 pb-1">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                VISITORS TODAY
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.visitors_today.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-border/30 pb-1">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                LEARNERS TODAY
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.learners_today.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 pb-1">
              <dt className="font-hand text-caption font-bold uppercase text-muted">
                MASTERED LAST 24H
              </dt>
              <dd className="font-mono text-sm font-bold text-ink">
                {data.mastered_24h.toLocaleString()}
              </dd>
            </div>
          </dl>

          {/* 24-bar mini chart of learners by hour */}
          <div className="mt-3 border-t border-border/30 pt-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-hand text-caption font-bold uppercase text-muted">
                LAST 24 HOURS
              </span>
              <span className="font-mono text-xs text-muted">PEAK {peakHourCount}/HR</span>
            </div>
            <svg
              role="img"
              aria-label={`Learners per hour over the last 24 hours, peak ${peakHourCount} learners in one hour`}
              data-testid="community-live-hourly-chart"
              viewBox="0 0 240 44"
              className="h-11 w-full"
            >
              {hourlyBars.map((count, idx) => {
                const height = count > 0 ? Math.max(4, Math.round((count / maxBar) * 38)) : 2
                const y = 42 - height
                return (
                  <rect
                    key={idx}
                    x={idx * 10 + 1}
                    y={y}
                    width={7}
                    height={height}
                    rx={1.5}
                    fill={count > 0 ? 'var(--color-blue)' : 'currentColor'}
                    fillOpacity={count > 0 ? 0.85 : 0.2}
                    stroke="currentColor"
                    strokeWidth={count > 0 ? 0.75 : 0}
                  />
                )
              })}
            </svg>
            <p className="sr-only">
              Hourly learner counts (oldest to newest): {hourlyBars.join(', ')}.
            </p>
          </div>

          <p className="mt-2 font-serif text-xs leading-relaxed text-muted">
            Anonymous counts, refreshed about every minute.
          </p>

          <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 border-t border-border/30 pt-2">
            <input
              type="checkbox"
              data-testid="community-live-opt-out"
              checked={optedOut}
              disabled={optOutBusy}
              onChange={(e) => void handleToggleOptOut(e.target.checked)}
              className="focus-ring h-4 w-4 accent-blue"
            />
            <span className="font-hand text-caption font-bold text-ink">
              Don&apos;t count me in live numbers
            </span>
          </label>

          <div className="mt-1">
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
