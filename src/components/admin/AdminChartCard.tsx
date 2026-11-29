'use client'

import type { ReactNode } from 'react'
import type { TooltipContentProps } from 'recharts'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'

export interface BrutalistLegendItem {
  label: string
  colorHex: string
}

export interface AdminChartCardProps {
  testId: string
  kicker: string
  title: string
  subtitle?: string
  ariaLabel?: string
  textAlternative?: string
  legend?: readonly BrutalistLegendItem[]
  onExportCsv?: () => void
  exportLabel?: string
  children: ReactNode
  className?: string
}

/**
 * Brutalist Tooltip renderer for Recharts charts: zero radius, 3px border, hard shadow.
 */
export function BrutalistChartTooltip({
  active,
  payload,
  label,
}: Pick<TooltipContentProps, 'active' | 'payload' | 'label'>) {
  if (!active || !payload || payload.length === 0) {
    return null
  }

  return (
    <div className="rounded-none border-3 border-border bg-paper p-2.5 text-ink shadow-hard-sm">
      {label !== undefined && label !== null && (
        <p className="mb-1 border-b-2 border-border pb-1 font-mono text-label font-bold uppercase text-ink">
          {String(label)}
        </p>
      )}
      <ul className="space-y-1">
        {payload.map((entry, idx) => {
          const val =
            entry.value === null || entry.value === undefined
              ? '—'
              : Array.isArray(entry.value)
                ? entry.value.join(', ')
                : String(entry.value)
          const unit = typeof entry.unit === 'string' ? entry.unit : ''
          return (
            <li
              key={`${String(entry.dataKey ?? entry.name ?? idx)}-${idx}`}
              className="flex items-center justify-between gap-3 font-mono text-label uppercase"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 border border-border"
                  style={{ backgroundColor: entry.color ?? '#000000' }}
                />
                <span>{String(entry.name ?? entry.dataKey ?? 'VALUE')}</span>
              </span>
              <span className="font-bold">
                {val}
                {unit}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Container panel for every Recharts visualization inside /admin.
 */
export function AdminChartCard({
  testId,
  kicker,
  title,
  subtitle,
  ariaLabel,
  textAlternative,
  legend,
  onExportCsv,
  exportLabel = 'CSV',
  children,
  className,
}: AdminChartCardProps) {
  return (
    <section
      data-testid={testId}
      className={cn(
        'flex min-w-0 flex-col justify-between gap-4 rounded-none border-3 border-border bg-paper p-4 text-ink shadow-hard sm:p-6',
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-3 border-border pb-3">
        <div className="min-w-0 space-y-1">
          <span className="block font-mono text-label font-bold uppercase text-ink">{kicker}</span>
          <h3 className="font-heading text-lg font-bold uppercase tracking-heading text-ink sm:text-xl">
            {title}
          </h3>
          {subtitle && <p className="font-serif text-sm text-ink">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {legend && legend.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {legend.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-none border-2 border-border px-2 py-0.5 font-mono text-label font-bold uppercase"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-3 w-3 border border-border"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}

          {onExportCsv && (
            <Button variant="secondary" size="sm" onClick={onExportCsv}>
              EXPORT {exportLabel}
            </Button>
          )}
        </div>
      </div>

      <div role="img" aria-label={ariaLabel ?? title} className="w-full min-w-0">
        {children}
      </div>
      {textAlternative && <p className="sr-only">{textAlternative}</p>}
    </section>
  )
}
