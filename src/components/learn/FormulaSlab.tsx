import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface FormulaSlabProps {
  id: string
  number: string
  tabLabel: string
  children: ReactNode
  bodyClassName?: string
  className?: string
}

/**
 * Bordered slab with a top numbered tab for formula learning blocks.
 * Prose areas stay strictly flat (no shadows or rotation).
 */
export function FormulaSlab({
  id,
  number,
  tabLabel,
  children,
  bodyClassName,
  className,
}: FormulaSlabProps) {
  return (
    <section
      id={id}
      data-formula-block={id}
      aria-labelledby={`${id}-tab`}
      className={cn('scroll-mt-24', className)}
    >
      <div
        id={`${id}-tab`}
        className="inline-flex items-center gap-2 rounded-wobbly-sm border-2 border-b-0 border-border bg-ink px-3 py-1 font-hand text-label font-bold text-paper"
      >
        <span>{number}</span>
        <span aria-hidden="true">{'//'}</span>
        <span>{tabLabel}</span>
      </div>
      <div
        className={cn(
          'rounded-wobbly border-2 border-border bg-paper p-4 text-ink shadow-hard-sm sm:p-6',
          bodyClassName
        )}
      >
        {children}
      </div>
    </section>
  )
}
