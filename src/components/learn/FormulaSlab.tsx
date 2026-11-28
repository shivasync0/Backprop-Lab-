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
        className="inline-flex items-center gap-2 rounded-none border-3 border-b-0 border-border bg-ink px-3 py-1 font-mono text-label font-bold uppercase text-paper"
      >
        <span>{number}</span>
        <span aria-hidden="true">{'//'}</span>
        <span>{tabLabel}</span>
      </div>
      <div
        className={cn(
          'rounded-none border-3 border-border bg-paper p-4 text-ink sm:p-6',
          bodyClassName
        )}
      >
        {children}
      </div>
    </section>
  )
}
