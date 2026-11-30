'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

export const FIRST_VISIT_NOTICE_STORAGE_KEY = 'backprop_first_visit_notice_ack_v1'

export interface FirstVisitNoticeProps {
  forceVisibleForTest?: boolean
}

function readNoticeDismissed(): boolean {
  try {
    return window.localStorage.getItem(FIRST_VISIT_NOTICE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeNoticeDismissed(): void {
  try {
    window.localStorage.setItem(FIRST_VISIT_NOTICE_STORAGE_KEY, '1')
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

/**
 * First-visit privacy notice rendered below the sticky TopBar explaining in plain
 * language what first-party learning data is tracked (events, progress, streaks)
 * and why, linking directly to `/privacy`. Dismissed persistently in localStorage.
 */
export function FirstVisitNotice({ forceVisibleForTest = false }: FirstVisitNoticeProps) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (forceVisibleForTest) {
      setVisible(true)
      return
    }
    if (readNoticeDismissed()) {
      setVisible(false)
    }
  }, [forceVisibleForTest])

  if (!visible) return null

  function handleDismiss() {
    writeNoticeDismissed()
    setVisible(false)
  }

  return (
    <aside
      aria-label="First-visit tracking notice"
      data-testid="first-visit-notice"
      className="relative z-30 w-full border-b-2 border-border bg-yellow px-3 py-3 text-on-yellow shadow-hard sm:px-6 md:fixed md:inset-x-0 md:bottom-0 md:z-40 md:border-b-0 md:border-t-2 lg:px-8"
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <span className="block font-mono text-label font-bold uppercase text-on-yellow">
            FIRST-VISIT PRIVACY NOTICE {'//'} FIRST-PARTY TELEMETRY ONLY
          </span>
          <p className="max-w-prose font-serif text-base text-on-yellow">
            We track first-party <strong>events</strong> (page views, reading time, code runs),
            formula <strong>progress</strong> (read, practiced, mastered), and daily study{' '}
            <strong>streaks</strong> solely to sync your mastery state, schedule spaced-repetition
            reviews, and award badges. No third-party trackers.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/privacy"
            data-testid="first-visit-privacy-link"
            className="focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none border-3 border-border bg-band px-3 py-2 font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline"
          >
            PRIVACY POLICY →
          </Link>
          <Link
            href="/terms"
            data-testid="first-visit-terms-link"
            className="focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none border-3 border-border bg-paper px-3 py-2 font-mono text-label font-bold uppercase text-ink underline-offset-4 hover:underline"
          >
            TERMS →
          </Link>
          <button
            type="button"
            data-testid="dismiss-first-visit-notice"
            onClick={handleDismiss}
            className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-none border-3 border-border bg-paper px-3 py-2 font-mono text-label font-bold uppercase text-ink shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
          >
            GOT IT
          </button>
        </div>
      </div>
    </aside>
  )
}
