import { cn } from '@/lib/utils'

export type StampStatus = 'UNSEEN' | 'READ' | 'PRACTICED' | 'MASTERED' | 'OVERDUE'

export interface StampProps {
  status: StampStatus
  animate?: boolean
  testId?: string
  className?: string
}

const STAMP_CLASSES: Record<StampStatus, string> = {
  UNSEEN: 'bg-paper text-ink -rotate-2',
  READ: 'bg-yellow text-on-yellow rotate-2',
  PRACTICED: 'bg-blue text-on-blue -rotate-2',
  MASTERED: 'bg-green text-on-green rotate-3',
  OVERDUE: 'bg-red text-on-red -rotate-3',
}

/**
 * Hand-stamped status badge rotated at most 3 degrees.
 */
export function Stamp({ status, animate = false, testId, className }: StampProps) {
  return (
    <span
      data-testid={testId}
      data-state={status}
      className={cn(
        'inline-flex shrink-0 select-none items-center rounded-wobbly-sm border-2 border-border px-3 py-1 font-hand text-label font-bold uppercase shadow-hard-sm',
        STAMP_CLASSES[status],
        animate && 'animate-stamp',
        className
      )}
    >
      {status}
    </span>
  )
}
