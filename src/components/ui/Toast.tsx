'use client'

import { useEffect } from 'react'
import { DoodleStickyNote } from '@/components/drawing'
import { cn } from '@/lib/utils'

export type ToastVariant = 'info' | 'success' | 'error' | 'warning'

export interface ToastProps {
  open?: boolean
  title?: string
  message: string
  variant?: ToastVariant
  inline?: boolean
  onDismiss?: () => void
  durationMs?: number
  className?: string
}

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  info: 'bg-blue text-on-blue',
  success: 'bg-green text-on-green',
  error: 'bg-red text-on-red',
  warning: 'bg-yellow text-on-yellow',
}

/**
 * Sticky-note toast rotated -2deg with peel motion (supports fixed or inline rendering).
 */
export function Toast({
  open = true,
  title,
  message,
  variant = 'info',
  inline = false,
  onDismiss,
  durationMs = 4000,
  className,
}: ToastProps) {
  useEffect(() => {
    if (!open || inline || !onDismiss || !durationMs) return
    const timer = window.setTimeout(onDismiss, durationMs)
    return () => window.clearTimeout(timer)
  }, [open, inline, onDismiss, durationMs])

  if (!open) return null

  const card = (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={cn(
        'animate-peel pointer-events-auto w-full max-w-sm -rotate-2 rounded-wobbly-sm border-2 border-border px-4 py-3 font-hand text-label font-bold shadow-hard',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <DoodleStickyNote className="mt-0.5 h-6 w-6 shrink-0" />
          <div className="space-y-0.5">
            {title && <p className="font-hand text-sm font-bold uppercase">{title}</p>}
            <p className="font-hand text-label">{message}</p>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-border bg-paper px-2 py-1 font-hand text-label font-bold text-ink hover:rotate-1"
          >
            X
          </button>
        )}
      </div>
    </div>
  )

  if (inline) return card

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-sm justify-end p-2 sm:bottom-6 sm:right-6">
      {card}
    </div>
  )
}
