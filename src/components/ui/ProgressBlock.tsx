import { cn } from '@/lib/utils'

export type ProgressCellState = 'mastered' | 'practiced' | 'read' | 'overdue' | 'empty'

export interface ProgressBlockCounts {
  total: number
  mastered: number
  practiced: number
  read: number
  overdue?: number
}

export type ProgressBlockSize = 'sm' | 'md' | 'lg'

export interface ProgressBlockProps {
  title?: string
  label?: string
  counts?: ProgressBlockCounts
  cells?: ProgressCellState[]
  size?: ProgressBlockSize
  ariaLabel?: string
  className?: string
}

const CELL_STYLES: Record<ProgressCellState, string> = {
  mastered: 'bg-green',
  practiced: 'bg-blue',
  read: 'bg-yellow',
  overdue: 'bg-red',
  empty: 'bg-paper',
}

const CELL_HATCH: Record<ProgressCellState, string | undefined> = {
  mastered:
    'repeating-linear-gradient(-45deg, rgba(13,21,38,0.22) 0 2px, transparent 2px 6px)',
  practiced:
    'repeating-linear-gradient(45deg, rgba(255,255,255,0.25) 0 2px, transparent 2px 6px)',
  read: 'repeating-linear-gradient(0deg, rgba(31,42,68,0.16) 0 1px, transparent 1px 5px)',
  overdue:
    'repeating-linear-gradient(-45deg, rgba(13,21,38,0.28) 0 2px, transparent 2px 5px)',
  empty: undefined,
}

const SIZE_CLASSES: Record<ProgressBlockSize, string> = {
  sm: 'w-20 sm:w-24',
  md: 'w-28 sm:w-36',
  lg: 'w-36 sm:w-44',
}

/**
 * Hand-drawn square ProgressBlock filled with scribble hatching in each state colour,
 * paired with a clear text label and screen-reader summary (never colour alone).
 */
export function ProgressBlock({
  title,
  label,
  counts,
  cells: explicitCells,
  size = 'md',
  ariaLabel,
  className,
}: ProgressBlockProps) {
  const displayTitle = title ?? label ?? 'Progress'

  let cells: ProgressCellState[]
  let masteredCount = 0
  let practicedCount = 0
  let readCount = 0
  let overdueCount = 0
  let emptyCount = 0

  if (explicitCells && explicitCells.length > 0) {
    cells = explicitCells
    for (const c of explicitCells) {
      if (c === 'mastered') masteredCount += 1
      else if (c === 'practiced') practicedCount += 1
      else if (c === 'read') readCount += 1
      else if (c === 'overdue') overdueCount += 1
      else emptyCount += 1
    }
  } else {
    const safeCounts = counts ?? { total: 1, mastered: 0, practiced: 0, read: 0, overdue: 0 }
    const total = Math.max(1, safeCounts.total)
    masteredCount = Math.max(0, Math.min(safeCounts.mastered, total))
    practicedCount = Math.max(0, Math.min(safeCounts.practiced, total - masteredCount))
    readCount = Math.max(0, Math.min(safeCounts.read, total - masteredCount - practicedCount))
    overdueCount = Math.max(
      0,
      Math.min(safeCounts.overdue ?? 0, total - masteredCount - practicedCount - readCount)
    )
    emptyCount = Math.max(
      0,
      total - masteredCount - practicedCount - readCount - overdueCount
    )
    cells = [
      ...Array<ProgressCellState>(masteredCount).fill('mastered'),
      ...Array<ProgressCellState>(practicedCount).fill('practiced'),
      ...Array<ProgressCellState>(readCount).fill('read'),
      ...Array<ProgressCellState>(overdueCount).fill('overdue'),
      ...Array<ProgressCellState>(emptyCount).fill('empty'),
    ]
  }

  const total = cells.length
  const cols = Math.ceil(Math.sqrt(total))
  const rows = Math.ceil(total / cols)
  const accessibleAria =
    ariaLabel ??
    `${displayTitle}: ${masteredCount} mastered, ${practicedCount} practiced, ${readCount} read, ${overdueCount} overdue, ${emptyCount} unread out of ${total} formulas`

  return (
    <div className={cn('inline-flex flex-col gap-2', className)}>
      <div
        role="img"
        aria-label={accessibleAria}
        className={cn(
          'aspect-square max-w-full rounded-wobbly border-2 border-border bg-paper p-1.5 shadow-hard',
          SIZE_CLASSES[size]
        )}
      >
        <div
          aria-hidden="true"
          className="grid h-full w-full gap-1"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          {cells.map((state, idx) => (
            <span
              key={idx}
              data-state={state}
              style={CELL_HATCH[state] ? { backgroundImage: CELL_HATCH[state] } : undefined}
              className={cn(
                'block h-full w-full rounded-wobbly-sm border border-border',
                CELL_STYLES[state]
              )}
            />
          ))}
        </div>
      </div>

      <span className="sr-only">{accessibleAria}</span>

      <p className="font-hand text-label font-bold text-ink">
        {displayTitle}: {masteredCount}/{total} MASTERED
      </p>
    </div>
  )
}
