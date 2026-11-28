import type { FormulaLearningState } from '@/lib/formula-content'
import { cn } from '@/lib/utils'

export interface FormulaStateStampProps {
  state?: FormulaLearningState
  className?: string
}

const STATE_STYLE: Record<FormulaLearningState, string> = {
  UNSEEN: 'bg-paper text-ink',
  READ: 'bg-yellow text-on-yellow',
  PRACTICED: 'bg-blue text-on-blue',
  MASTERED: 'bg-green text-on-green',
}

/**
 * Decorative rotated status stamp displayed at the top right of a formula page.
 */
export function FormulaStateStamp({ state = 'UNSEEN', className }: FormulaStateStampProps) {
  return (
    <div
      data-testid="formula-state-stamp"
      data-state={state}
      aria-label={`Formula learning state: ${state}`}
      className={cn(
        'inline-block shrink-0 rotate-3 select-none rounded-none border-3 border-border px-3 py-1.5 font-mono text-label font-bold uppercase shadow-hard-sm',
        STATE_STYLE[state],
        className
      )}
    >
      {state}
    </div>
  )
}
