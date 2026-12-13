'use client'

import {
  SUPPORT_LINK_LABELS,
  getSupportUrl,
  parseSupportUrl,
  type SupportLabelVariant,
  type SupportPlacement,
} from '@/lib/support'
import { cn } from '@/lib/utils'

export interface SupportLinkProps {
  variant?: 'header' | 'footer' | 'card' | 'inline'
  placement: SupportPlacement
  labelVariant?: SupportLabelVariant
  supportUrlOverride?: string | null
  className?: string
}

function CoffeeCupDoodle() {
  return (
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
      <path d="M17 8h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path d="M5 8h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8Z" />
      <path d="M8 3.5c0 1 .8 1.5.8 2.5" />
      <path d="M12 3c0 1 .8 1.5.8 2.5" />
    </svg>
  )
}

function trackSupportClick(placement: SupportPlacement) {
  void import('@/lib/client/eventTracker').then(({ eventTracker }) => {
    eventTracker.track('support_click', null, { placement })
    void eventTracker.flush({ useBeacon: true })
  })
}

export function SupportLink({
  variant = 'inline',
  placement,
  labelVariant = 'default',
  supportUrlOverride,
  className,
}: SupportLinkProps) {
  const url =
    supportUrlOverride !== undefined ? parseSupportUrl(supportUrlOverride) : getSupportUrl()

  if (!url) {
    return null
  }

  const label = SUPPORT_LINK_LABELS[labelVariant]

  if (variant === 'card') {
    return (
      <aside
        data-testid={`support-card-${placement}`}
        className={cn(
          'flex flex-col justify-between gap-3 rounded-wobbly-sm border-2 border-border bg-paper p-4 text-ink shadow-hard-sm sm:flex-row sm:items-center',
          className
        )}
      >
        <div className="space-y-1">
          <p className="font-hand text-base font-bold text-ink">
            Enjoying the interactive formulas?
          </p>
          <p className="font-serif text-sm text-pencil">
            Optional tip jar — helps cover hosting, domain, and database costs.
          </p>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackSupportClick(placement)}
          data-testid={`support-link-${placement}`}
          className="focus-ring transition-interact inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-wobbly-sm border-2 border-border bg-yellow px-4 py-2 font-hand text-label font-bold text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
        >
          <CoffeeCupDoodle />
          <span>{label}</span>
        </a>
      </aside>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      onClick={() => trackSupportClick(placement)}
      data-testid={`support-link-${placement}`}
      className={cn(
        'focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 font-hand text-label font-bold underline-offset-4',
        variant === 'header'
          ? 'px-1.5 text-on-band hover:underline'
          : 'text-ink underline',
        className
      )}
    >
      <CoffeeCupDoodle />
      <span className={variant === 'header' ? 'hidden lg:inline' : undefined}>{label}</span>
    </a>
  )
}
