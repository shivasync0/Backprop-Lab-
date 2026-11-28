'use client'

import { useEffect, useRef, useState } from 'react'
import { eventTracker, type EventTracker } from '@/lib/client/eventTracker'

export const DEFAULT_MIN_SCROLL_RATIO = 0.7
export const DEFAULT_MIN_ACTIVE_MS = 20_000
export const DEFAULT_IDLE_TIMEOUT_MS = 30_000
export const DEFAULT_TICK_MS = 1_000

const INPUT_EVENTS = [
  'pointerdown',
  'keydown',
  'mousemove',
  'wheel',
  'touchstart',
  'scroll',
] as const

export interface UseReadTrackerOptions {
  formulaId: string
  sentinelIds: readonly string[]
  alreadyRead?: boolean
  minScrollRatio?: number
  minActiveMs?: number
  idleTimeoutMs?: number
  tickMs?: number
  tracker?: Pick<EventTracker, 'track'>
  onReadComplete?: (formulaId: string) => void
}

export interface ReadTrackerState {
  activeMs: number
  scrollRatio: number
  seenCount: number
  totalSentinels: number
  hasCompleted: boolean
}

/**
 * Tracks formula reading progress and marks the formula as read ONLY when:
 * 1. >= 70% of section sentinels have scrolled into view (IntersectionObserver)
 * 2. >= 20s of active time has accumulated (tab visible AND input within last 30s)
 */
export function useReadTracker({
  formulaId,
  sentinelIds,
  alreadyRead = false,
  minScrollRatio = DEFAULT_MIN_SCROLL_RATIO,
  minActiveMs = DEFAULT_MIN_ACTIVE_MS,
  idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  tickMs = DEFAULT_TICK_MS,
  tracker = eventTracker,
  onReadComplete,
}: UseReadTrackerOptions): ReadTrackerState {
  const [activeMs, setActiveMs] = useState(0)
  const [seenIds, setSeenIds] = useState<string[]>([])
  const [hasCompleted, setHasCompleted] = useState(alreadyRead)

  const activeMsRef = useRef(0)
  const seenSetRef = useRef<Set<string>>(new Set())
  const lastInputAtRef = useRef<number | null>(null)
  const completedRef = useRef(alreadyRead)
  const onReadCompleteRef = useRef(onReadComplete)
  onReadCompleteRef.current = onReadComplete

  const totalSentinels = sentinelIds.length
  const sentinelKey = sentinelIds.join('|')
  const sentinelIdsRef = useRef(sentinelIds)
  sentinelIdsRef.current = sentinelIds
  const scrollRatio = totalSentinels > 0 ? seenIds.length / totalSentinels : 0

  useEffect(() => {
    completedRef.current = alreadyRead
    if (alreadyRead) {
      setHasCompleted(true)
    }
  }, [alreadyRead])

  useEffect(() => {
    seenSetRef.current = new Set()
    activeMsRef.current = 0
    lastInputAtRef.current = null
    completedRef.current = alreadyRead
    setSeenIds([])
    setActiveMs(0)
    setHasCompleted(alreadyRead)
  }, [formulaId, alreadyRead, sentinelKey])

  useEffect(() => {
    if (completedRef.current) return

    function tryComplete() {
      if (completedRef.current || totalSentinels === 0) return
      const ratio = seenSetRef.current.size / totalSentinels
      if (ratio >= minScrollRatio && activeMsRef.current >= minActiveMs) {
        completedRef.current = true
        setHasCompleted(true)
        tracker.track('read_complete', formulaId, {
          scrollRatio: Number(ratio.toFixed(3)),
          activeMs: activeMsRef.current,
        })
        onReadCompleteRef.current?.(formulaId)
      }
    }

    function recordInput() {
      lastInputAtRef.current = Date.now()
    }

    for (const eventName of INPUT_EVENTS) {
      window.addEventListener(eventName, recordInput, { passive: true })
    }

    let observer: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          let changed = false
          for (const entry of entries) {
            if (
              entry.isIntersecting &&
              entry.target.id &&
              !seenSetRef.current.has(entry.target.id)
            ) {
              seenSetRef.current.add(entry.target.id)
              changed = true
            }
          }
          if (changed) {
            setSeenIds(Array.from(seenSetRef.current))
            tryComplete()
          }
        },
        { threshold: 0.1 }
      )

      for (const id of sentinelIdsRef.current) {
        const el = document.getElementById(id)
        if (el) observer.observe(el)
      }
    }

    const timer = setInterval(() => {
      if (completedRef.current) return
      const isVisible = typeof document === 'undefined' || document.visibilityState === 'visible'
      const lastInput = lastInputAtRef.current
      const hasRecentInput = lastInput !== null && Date.now() - lastInput <= idleTimeoutMs

      if (isVisible && hasRecentInput) {
        activeMsRef.current += tickMs
        setActiveMs(activeMsRef.current)
        tryComplete()
      }
    }, tickMs)

    return () => {
      clearInterval(timer)
      observer?.disconnect()
      for (const eventName of INPUT_EVENTS) {
        window.removeEventListener(eventName, recordInput)
      }
    }
  }, [
    formulaId,
    sentinelKey,
    totalSentinels,
    minScrollRatio,
    minActiveMs,
    idleTimeoutMs,
    tickMs,
    tracker,
  ])

  return {
    activeMs,
    scrollRatio,
    seenCount: seenIds.length,
    totalSentinels,
    hasCompleted,
  }
}
