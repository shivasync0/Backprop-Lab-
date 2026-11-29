import type { ActivityHeatmapData, HeatmapFillLevel } from '@/lib/dashboard'
import { cn } from '@/lib/utils'

export interface ActivityHeatmapProps {
  heatmap: ActivityHeatmapData
}

const LEVEL_CLASSES: Record<HeatmapFillLevel, string> = {
  0: 'bg-paper',
  1: 'bg-yellow',
  2: 'bg-blue',
  3: 'bg-green',
}

/**
 * 52-week x 7-day neo-brutalist activity heatmap of square black-bordered cells
 * with 4 discrete fill levels grouped by the user's timezone calendar date.
 */
export function ActivityHeatmap({ heatmap }: ActivityHeatmapProps) {
  return (
    <div data-testid="activity-heatmap" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <span className="block font-mono text-label font-bold uppercase text-ink">
            52-WEEK ACTIVITY MATRIX // {heatmap.timeZone}
          </span>
          <span className="block font-mono text-label uppercase text-ink">
            {heatmap.startDate} → {heatmap.endDate} · {heatmap.totalEvents} EVENTS ACROSS{' '}
            {heatmap.activeDays} ACTIVE DAY{heatmap.activeDays === 1 ? '' : 'S'}
          </span>
        </div>

        {/* 4-level heatmap legend */}
        <div
          data-testid="heatmap-legend"
          aria-label="Activity heatmap fill levels"
          className="flex flex-wrap items-center gap-2 font-mono text-label uppercase text-ink"
        >
          <span>LESS</span>
          <span
            title="0 events"
            className="inline-block h-3.5 w-3.5 rounded-full border-2 border-border bg-paper"
          />
          <span
            title="1-2 events"
            className="inline-block h-3.5 w-3.5 rounded-full border-2 border-border bg-yellow"
          />
          <span
            title="3-5 events"
            className="inline-block h-3.5 w-3.5 rounded-full border-2 border-border bg-blue"
          />
          <span
            title="6+ events"
            className="inline-block h-3.5 w-3.5 rounded-full border-2 border-border bg-green"
          />
          <span>MORE (0 / 1-2 / 3-5 / 6+)</span>
        </div>
      </div>

      {/* Scroll-safe container so 52 columns never overflow 360px mobile */}
      <div
        tabIndex={0}
        aria-label="52-week activity heatmap grid"
        className="focus-ring max-w-full overflow-x-auto rounded-wobbly border-2 border-border bg-paper p-3"
      >
        <div
          role="grid"
          aria-label={`52-week activity heatmap (${heatmap.cells.length} days)`}
          className="flex w-max flex-col gap-1.5"
        >
          {Array.from({ length: 7 }, (_, rowIndex) => (
            <div key={rowIndex} role="row" className="flex gap-1.5">
              {heatmap.cells
                .filter((_, idx) => idx % 7 === rowIndex)
                .map((cell) => (
                  <div
                    key={cell.date}
                    role="gridcell"
                    data-date={cell.date}
                    data-heatmap-level={cell.level}
                    aria-label={`${cell.date}: ${cell.count} event${cell.count === 1 ? '' : 's'}`}
                    title={`${cell.date}: ${cell.count} event${cell.count === 1 ? '' : 's'}`}
                    className={cn(
                      'h-3 w-3 rounded-full border border-border',
                      LEVEL_CLASSES[cell.level]
                    )}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>

      {heatmap.totalEvents === 0 && (
        <p
          data-testid="heatmap-empty-state"
          className="font-mono text-label font-bold uppercase text-ink"
        >
          NOTHING LOGGED YET. READ A FORMULA, RUN CODE, OR PASS A CHECK TO MARK TODAY.
        </p>
      )}
    </div>
  )
}
