'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { DoodleTapeStrip } from '@/components/drawing'
import { cn } from '@/lib/utils'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  footer?: ReactNode
  children?: ReactNode
  className?: string
}

/**
 * Sticky-note modal dialog using native <dialog>.showModal() for focus trap & Escape.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  children,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal()
        } else {
          dialog.setAttribute('open', '')
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close()
      } else {
        dialog.removeAttribute('open')
      }
    }
  }, [open])

  function handleBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      onClose()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
      className={cn(
        'm-auto overflow-visible rounded-wobbly border-2 border-border bg-paper text-ink shadow-hard',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2"
      >
        <DoodleTapeStrip />
      </div>

      <div className="flex items-center justify-between gap-4 border-b-2 border-border px-4 py-3 sm:px-6 sm:py-4">
        <h2 id={titleId} className="font-display text-h3 tracking-heading text-ink">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-border bg-paper px-3 py-1.5 font-hand text-label font-bold text-ink shadow-hard-sm hover:rotate-1 hover:shadow-none active:translate-x-[2px] active:translate-y-[2px]"
        >
          CLOSE [X]
        </button>
      </div>

      <div className="max-h-[70vh] overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        {description && (
          <p id={descriptionId} className="mb-4 font-serif text-prose text-ink">
            {description}
          </p>
        )}
        {children}
      </div>

      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border px-4 py-3 sm:px-6 sm:py-4">
          {footer}
        </div>
      )}
    </dialog>
  )
}
