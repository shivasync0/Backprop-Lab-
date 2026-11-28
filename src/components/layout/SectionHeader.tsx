import { cn } from '@/lib/utils'

export interface SectionHeaderProps {
  /** Section number from 1 to 20, rendered as zero-padded outline-stroked type (01–20). */
  number: number
  title: string
  kicker?: string
  id?: string
  className?: string
}

/**
 * Formats a section number into zero-padded 01–20 string.
 */
export function formatSectionNumber(num: number): string {
  const clamped = Math.min(20, Math.max(1, Math.trunc(num)))
  return String(clamped).padStart(2, '0')
}

/**
 * Printed-form section header with oversized outline-stroked section numeral (01–20)
 * placed behind a crisp flat header plate.
 */
export function SectionHeader({ number, title, kicker, id, className }: SectionHeaderProps) {
  const padded = formatSectionNumber(number)

  return (
    <div
      className={cn(
        'relative flex min-h-[5.5rem] items-center overflow-hidden border-b-3 border-border bg-paper px-4 py-5 sm:min-h-[7rem] sm:px-6 lg:px-8',
        className
      )}
    >
      <span
        aria-hidden="true"
        data-testid={`section-numeral-${padded}`}
        className="section-numeral absolute left-3 top-1/2 z-0 -translate-y-1/2 sm:left-6"
      >
        {padded}
      </span>

      <div className="relative z-10 inline-block bg-paper py-0.5 pr-3">
        {kicker && <p className="font-mono text-label font-bold uppercase text-ink">{kicker}</p>}
        <h2 id={id} className="font-heading text-h2 font-bold uppercase tracking-heading text-ink">
          {title}
        </h2>
      </div>
    </div>
  )
}
