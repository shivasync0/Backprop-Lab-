'use client'

import { useEffect, useState } from 'react'
import {
  canShowSupportThankYou,
  getSupportUrl,
  markSupportThankYouShown,
  parseSupportUrl,
} from '@/lib/support'
import { SupportLink } from './SupportLink'

export interface SupportThankYouCardProps {
  supportUrlOverride?: string | null
}

/**
 * Dismissible non-modal thank-you card shown after a review session or section completes,
 * capped to once every 7 days per browser in localStorage.
 */
export function SupportThankYouCard({ supportUrlOverride }: SupportThankYouCardProps) {
  const [visible, setVisible] = useState(false)

  const url =
    supportUrlOverride !== undefined ? parseSupportUrl(supportUrlOverride) : getSupportUrl()

  useEffect(() => {
    if (!url || typeof window === 'undefined') return
    if (canShowSupportThankYou(window.localStorage)) {
      markSupportThankYouShown(window.localStorage)
      setVisible(true)
    }
  }, [url])

  if (!url || !visible) {
    return null
  }

  function handleDismiss() {
    if (typeof window !== 'undefined') {
      markSupportThankYouShown(window.localStorage)
    }
    setVisible(false)
  }

  return (
    <aside
      aria-label="Support Backprop Lab"
      data-testid="support-thank-you-card"
      className="space-y-3 rounded-wobbly-sm border-2 border-border bg-paper p-4 text-ink shadow-hard-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="font-mono text-xs font-bold uppercase text-pencil">
            NICE WORK // SESSION COMPLETE
          </span>
          <h3 className="font-display text-lg tracking-heading text-ink">
            Glad those formulas clicked!
          </h3>
        </div>
        <button
          type="button"
          data-testid="dismiss-support-thank-you"
          onClick={handleDismiss}
          className="focus-ring min-h-[44px] min-w-[44px] rounded-wobbly-sm border-2 border-border bg-paper px-3 font-hand text-xs font-bold text-ink hover:bg-band hover:text-on-band"
        >
          DISMISS
        </button>
      </div>

      <SupportLink
        variant="card"
        placement="thank_you"
        labelVariant="lighter"
        supportUrlOverride={supportUrlOverride}
      />
    </aside>
  )
}
