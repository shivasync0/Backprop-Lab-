'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '@/lib/client/supabaseBrowser'
import { cn } from '@/lib/utils'

export interface NavReviewLinkProps {
  initialCount?: number
}

/**
 * TopBar navigation link to `/review` showing a high-contrast due-for-review count badge.
 * Polls `/api/reviews/due` only when an authenticated/anonymous Supabase session exists,
 * and updates immediately on `backprop:reviews-changed` or `backprop:formula-state`.
 */
export function NavReviewLink({ initialCount = 0 }: NavReviewLinkProps) {
  const [count, setCount] = useState<number>(initialCount)

  useEffect(() => {
    setCount(initialCount)
  }, [initialCount])

  const refreshDueCount = useCallback(async () => {
    try {
      const res = await fetch('/api/reviews/due', {
        method: 'GET',
        credentials: 'same-origin',
      })
      if (!res.ok) return
      const json = (await res.json()) as { count?: number }
      if (typeof json.count === 'number' && Number.isFinite(json.count)) {
        setCount(Math.max(0, json.count))
      }
    } catch {
      // Ignore transient network errors in header polling
    }
  }, [])

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    let active = true

    if (supabase) {
      void supabase.auth.getUser().then(({ data }) => {
        if (active && data.user) {
          void refreshDueCount()
        }
      })

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return
        if (session?.user) {
          void refreshDueCount()
        } else {
          setCount(0)
        }
      })

      const handleReviewEvent = (evt: Event) => {
        const detail = (evt as CustomEvent<{ remainingCount?: number }>).detail
        if (typeof detail?.remainingCount === 'number') {
          setCount(Math.max(0, detail.remainingCount))
          return
        }
        void refreshDueCount()
      }

      window.addEventListener('backprop:reviews-changed', handleReviewEvent)
      window.addEventListener('backprop:formula-state', handleReviewEvent)

      return () => {
        active = false
        subscription.unsubscribe()
        window.removeEventListener('backprop:reviews-changed', handleReviewEvent)
        window.removeEventListener('backprop:formula-state', handleReviewEvent)
      }
    }

    const handleLocalEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ remainingCount?: number }>).detail
      if (typeof detail?.remainingCount === 'number') {
        setCount(Math.max(0, detail.remainingCount))
      }
    }

    window.addEventListener('backprop:reviews-changed', handleLocalEvent)
    return () => {
      active = false
      window.removeEventListener('backprop:reviews-changed', handleLocalEvent)
    }
  }, [refreshDueCount])

  const hasDue = count > 0

  return (
    <Link
      href="/review"
      data-testid="nav-review-link"
      className="focus-ring inline-flex shrink-0 items-center gap-1.5 font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline"
    >
      <span>REVIEW</span>
      <span
        data-testid="nav-review-badge"
        aria-label={`${count} formula${count === 1 ? '' : 's'} due for review`}
        className={cn(
          'inline-flex min-w-[1.25rem] items-center justify-center rounded-none border-2 border-on-band px-1 py-0.5 font-mono text-label font-bold leading-none',
          hasDue ? 'bg-red text-on-red' : 'bg-band text-on-band'
        )}
      >
        {count}
      </span>
    </Link>
  )
}
