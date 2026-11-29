import { DoodleTallyMarks } from '@/components/drawing'
import { cn } from '@/lib/utils'

export interface TallyStreakProps {
  days: number
  freezes?: number
  className?: string
}

/**
 * Hand-drawn streak tally counter grouped in sets of five.
 */
export function TallyStreak({ days, freezes = 0, className }: TallyStreakProps) {
  const safeDays = Math.max(0, Math.floor(days))
  const fullGroups = Math.floor(safeDays / 5)
  const remainder = safeDays % 5
  const visibleGroups = Math.min(fullGroups, 6)

  return (
    <div
      role="group"
      aria-label={`${safeDays} day streak, ${freezes} freeze available`}
      className={cn(
        'inline-flex flex-wrap items-center gap-3 rounded-wobbly border-2 border-border bg-yellow px-4 py-3 text-on-yellow shadow-hard-sm',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-1" aria-hidden="true">
        {safeDays === 0 ? (
          <DoodleTallyMarks count={0} />
        ) : (
          <>
            {Array.from({ length: visibleGroups }).map((_, idx) => (
              <DoodleTallyMarks key={`g-${idx}`} count={5} />
            ))}
            {remainder > 0 && <DoodleTallyMarks count={remainder} />}
            {fullGroups > 6 && (
              <span className="font-mono text-sm font-bold">+{fullGroups - 6}x5</span>
            )}
          </>
        )}
      </div>

      <div className="space-y-0.5">
        <p className="font-display text-2xl leading-none">
          {safeDays} DAY{safeDays === 1 ? '' : 'S'}
        </p>
        <p className="font-hand text-label font-bold">
          {freezes} FREEZE{freezes === 1 ? '' : 'S'} READY
        </p>
      </div>
    </div>
  )
}
