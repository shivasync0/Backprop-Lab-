import { cn } from '@/lib/utils'

export type ProgressCellState = 'mastered' | 'practiced' | 'read' | 'overdue' | 'empty'

export interface ProgressCounts {
  total: number
  mastered?: number
  practiced?: number
  read?: number
  overdue?: number
}

export type ProgressBlockSize = 'sm' | 'md' | 'lg'

export interface ProgressBlockProps {
  cells?: ProgressCellState[]
  counts?: ProgressCounts
  title?: string
  label?: string
  size?: ProgressBlockSize
  className?: string
}

const CELL_COLORS: Record<ProgressCellState, string> = {
  mastered: 'bg-green',
  practiced: 'bg-blue',
  read: 'bg-yellow',
  overdue: 'bg-red',
  empty: 'bg-paper',
}

const SIZE_CLASSES: Record<ProgressBlockSize, string> = {
  sm: 'w-28',
  md: 'w-40',
  lg: 'w-52',
}

function expandCounts(counts: ProgressCounts): ProgressCellState[] {
  const total = Math.max(1, counts.total)
  const result: ProgressCellState[] = []

  const pushState = (state: ProgressCellState, n = 0) => {
    const safeCount = Math.max(0, Math.min(n, total - result.length))
    for (let i = 0; i < safeCount; i++) {
      result.push(state)
    }
  }

  pushState('mastered', counts.mastered)
  pushState('practiced', counts.practiced)
  pushState('read', counts.read)
  pushState('overdue', counts.overdue)

  while (result.length < total) {
    result.push('empty')
  }

  return result
}

/**
 * Square grid of cells filled with learning-state colors and an accessible text label.
 */
export function ProgressBlock({
  cells,
  counts,
  title,
  label,
  size = 'md',
  className,
}: ProgressBlockProps) {
  const cellList = cells && cells.length > 0 ? cells : expandCounts(counts ?? { total: 9 })
  const cols = Math.max(1, Math.ceil(Math.sqrt(cellList.length)))
  const totalSlots = cols * cols

  const tallies = cellList.reduce(
    (acc, state) => {
      acc[state] += 1
      return acc
    },
    { mastered: 0, practiced: 0, read: 0, overdue: 0, empty: 0 }
  )

  const defaultSummary = [
    `${tallies.mastered}/${cellList.length} mastered`,
    tallies.practiced > 0 ? `${tallies.practiced} practiced` : null,
    tallies.read > 0 ? `${tallies.read} read` : null,
    tallies.overdue > 0 ? `${tallies.overdue} overdue` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const accessibleAria = `${title ? `${title}: ` : ''}${tallies.mastered} mastered, ${tallies.practiced} practiced, ${tallies.read} read, ${tallies.overdue} overdue, ${tallies.empty} unread out of ${cellList.length}`

  return (
    <figure className={cn('inline-block max-w-full', className)}>
      {title && (
        <figcaption className="mb-2 font-mono text-label font-bold uppercase text-ink">
          {title}
        </figcaption>
      )}

      <div
        role="img"
        aria-label={accessibleAria}
        className={cn(
          'aspect-square max-w-full rounded-none border-3 border-border bg-paper p-1.5 shadow-hard',
          SIZE_CLASSES[size]
        )}
      >
        <div
          aria-hidden="true"
          className="grid h-full w-full gap-1"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {cellList.map((state, index) => (
            <div
              key={index}
              data-state={state}
              className={cn('rounded-none border-2 border-border', CELL_COLORS[state])}
            />
          ))}
          {Array.from({ length: totalSlots - cellList.length }).map((_, padIndex) => (
            <div key={`pad-${padIndex}`} aria-hidden="true" />
          ))}
        </div>
      </div>

      <span className="sr-only">{accessibleAria}</span>

      <p className="mt-3 font-mono text-label font-bold uppercase text-ink">
        {label ?? defaultSummary}
      </p>
    </figure>
  )
}
