'use client'

import { useEffect } from 'react'
import { cn } from '@/lib/utils'

export type ToastVariant = 'info' | 'success' | 'warning' | 'error'

export interface ToastProps {
  message: string
  title?: string
  variant?: ToastVariant
  open?: boolean
  onDismiss?: () => void
  inline?: boolean
  durationMs?: number
  className?: string
}

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  info: 'bg-blue text-on-blue',
  success: 'bg-green text-on-green',
  warning: 'bg-yellow text-on-yellow',
  error: 'bg-red text-on-red',
}

/**
 * Slanted sticker notification (-2deg rotation) with WCAG-AA foregrounds.
 * Use `inline` when embedding directly inside a layout or showcase; default floats bottom-right.
 */
export function Toast({
  message,
  title,
  variant = 'info',
  open = true,
  onDismiss,
  inline = false,
  durationMs,
  className,
}: ToastProps) {
  useEffect(() => {
    if (!open || !onDismiss || !durationMs) return
    const timer = window.setTimeout(onDismiss, durationMs)
    return () => window.clearTimeout(timer)
  }, [open, onDismiss, durationMs])

  if (!open) return null

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={cn(
        'w-full max-w-sm -rotate-2 rounded-none border-3 border-border px-4 py-3 font-mono text-label font-bold uppercase shadow-hard',
        VARIANT_CLASSES[variant],
        !inline && 'fixed bottom-4 right-4 z-50 max-w-[calc(100vw-2rem)] sm:max-w-sm',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {title && <p className="font-heading text-sm font-bold tracking-heading">{title}</p>}
          <p className="break-words">{message}</p>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-none border-3 border-border bg-paper px-2 py-1 font-mono text-label font-bold uppercase text-ink hover:translate-x-[2px] hover:translate-y-[2px]"
          >
            X
          </button>
        )}
      </div>
    </div>
  )
}
