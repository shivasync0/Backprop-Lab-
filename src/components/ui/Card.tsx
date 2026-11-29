import { forwardRef, type HTMLAttributes } from 'react'
import { DoodleTapeStrip } from '@/components/drawing'
import { cn } from '@/lib/utils'

export type CardPadding = 'none' | 'sm' | 'md' | 'lg'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean
  taped?: boolean
  padding?: CardPadding
}

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-6',
  lg: 'p-6 sm:p-8',
}

/**
 * Notebook paper card with 2px wobbly pen-ink border, offset ink shadow,
 * and optional masking tape strip at the top edge.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { interactive = false, taped = false, padding = 'md', className, children, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      className={cn(
        'relative rounded-wobbly border-2 border-border bg-paper text-ink shadow-hard',
        PADDING_CLASSES[padding],
        interactive &&
          'transition-interact focus-ring hover:rotate-[0.5deg] hover:shadow-hard-sm active:translate-x-[2px] active:translate-y-[2px] active:rotate-0 active:shadow-none',
        className
      )}
      {...props}
    >
      {taped && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2"
        >
          <DoodleTapeStrip />
        </div>
      )}
      {children}
    </div>
  )
})
