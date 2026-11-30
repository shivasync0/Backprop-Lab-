'use client'

import { useEffect, useRef } from 'react'
import { EYE_HEARTBEAT_INTERVAL_MS, EYE_IDLE_TIMEOUT_MS } from '@/lib/community-pulse'

export function isDoNotTrackEnabled(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { msDoNotTrack?: string }
  const win = typeof window !== 'undefined' ? (window as Window & { doNotTrack?: string }) : null
  const dnt = nav.doNotTrack || win?.doNotTrack || nav.msDoNotTrack
  return dnt === '1' || dnt === 'yes'
}

export interface UsePresenceOptions {
  optedOut?: boolean
  enabled?: boolean
}

/**
 * Sends lightweight anonymous session presence heartbeats every 60s while visible,
 * pausing in background tabs and stopping after 30 minutes of user inactivity.
 * Respects Do Not Track and explicit opt-out.
 */
export function usePresence({ optedOut = false, enabled = true }: UsePresenceOptions = {}) {
  const lastActivityRef = useRef<number>(Date.now())

  useEffect(() => {
    if (!enabled || optedOut || isDoNotTrackEnabled()) return
    if (typeof window === 'undefined' || typeof fetch !== 'function') return

    lastActivityRef.current = Date.now()

    function sendHeartbeat() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastActivityRef.current > EYE_IDLE_TIMEOUT_MS) return

      void fetch('/api/presence/heartbeat', {
        method: 'POST',
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => {
        // Fail silently
      })
    }

    function markActivity() {
      lastActivityRef.current = Date.now()
    }

    let timer: number | null = null

    function startInterval() {
      if (timer !== null) window.clearInterval(timer)
      if (document.visibilityState === 'visible') {
        timer = window.setInterval(sendHeartbeat, EYE_HEARTBEAT_INTERVAL_MS)
      }
    }

    function stopInterval() {
      if (timer !== null) {
        window.clearInterval(timer)
        timer = null
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        lastActivityRef.current = Date.now()
        sendHeartbeat()
        startInterval()
      } else {
        stopInterval()
      }
    }

    sendHeartbeat()
    startInterval()

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pointerdown', markActivity, { passive: true })
    window.addEventListener('keydown', markActivity, { passive: true })
    window.addEventListener('scroll', markActivity, { passive: true })

    return () => {
      stopInterval()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pointerdown', markActivity)
      window.removeEventListener('keydown', markActivity)
      window.removeEventListener('scroll', markActivity)
    }
  }, [optedOut, enabled])
}
