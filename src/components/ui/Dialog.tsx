'use client'

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}

/**
 * Native HTML <dialog> modal with hard 6px offset shadow, 3px border,
 * built-in Escape/focus-trap behavior via showModal(), and backdrop dismiss.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return

    if (open) {
      if (!el.open) {
        if (typeof el.showModal === 'function') {
          el.showModal()
        } else {
          el.setAttribute('open', '')
        }
      }
    } else if (el.open) {
      if (typeof el.close === 'function') {
        el.close()
      } else {
        el.removeAttribute('open')
      }
    }
  }, [open])

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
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
        'rounded-none border-3 border-border bg-paper p-0 text-ink shadow-hard',
        className
      )}
    >
      <div className="flex items-center justify-between gap-4 border-b-3 border-border bg-paper px-4 py-3 sm:px-6">
        <h2
          id={titleId}
          className="font-heading text-lg font-bold uppercase tracking-heading text-ink sm:text-xl"
        >
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-none border-3 border-border bg-paper px-2.5 py-2 font-mono text-label font-bold uppercase text-ink shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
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
        <div className="flex flex-wrap items-center justify-end gap-3 border-t-3 border-border bg-paper px-4 py-3 sm:px-6">
          {footer}
        </div>
      )}
    </dialog>
  )
}
