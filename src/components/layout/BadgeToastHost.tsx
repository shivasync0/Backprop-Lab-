'use client'

import { useEffect, useRef, useState } from 'react'
import { Toast } from '@/components/ui'
import { BADGES_EARNED_EVENT, type AwardedBadgePayload } from '@/lib/badges'

/**
 * Listens globally for `backprop:badges-earned` events dispatched by event/quiz/review
 * responses and displays a slanted neo-brutalist sticker Toast notification (`-2deg`).
 */
export function BadgeToastHost() {
  const [queue, setQueue] = useState<AwardedBadgePayload[]>([])
  const seenIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    function handleBadgesEarned(event: Event) {
      const detail = (event as CustomEvent<{ badges?: AwardedBadgePayload[] }>).detail
      const incoming = detail?.badges ?? []
      const fresh: AwardedBadgePayload[] = []

      for (const badge of incoming) {
        if (!badge?.id || seenIdsRef.current.has(badge.id)) continue
        seenIdsRef.current.add(badge.id)
        fresh.push(badge)
      }

      if (fresh.length > 0) {
        setQueue((prev) => [...prev, ...fresh])
      }
    }

    window.addEventListener(BADGES_EARNED_EVENT, handleBadgesEarned)
    return () => {
      window.removeEventListener(BADGES_EARNED_EVENT, handleBadgesEarned)
    }
  }, [])

  const active = queue[0]
  if (!active) return null

  return (
    <div data-testid="badge-sticker-toast">
      <Toast
        open={true}
        variant="success"
        title={`BADGE EARNED // ${active.name}`}
        message={active.description}
        durationMs={6500}
        onDismiss={() => setQueue((prev) => prev.slice(1))}
      />
    </div>
  )
}
