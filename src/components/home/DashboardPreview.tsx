import Link from 'next/link'
import { ProgressBlock, Tag } from '@/components/ui'

export function DashboardPreview() {
  return (
    <div
      data-testid="landing-dashboard-preview"
      className="grid grid-cols-12 border-t-3 border-border"
    >
      {/* Left: Sample mastery matrix + streak sticker */}
      <div className="col-span-12 flex flex-col justify-between gap-6 border-b-3 border-border p-4 sm:p-6 lg:col-span-6 lg:border-b-0 lg:border-r-3 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-label font-bold uppercase text-ink">
              SAMPLE CONTROL PANEL
            </span>
            <p className="font-heading text-3xl font-bold uppercase tracking-heading text-ink">
              14 / 100 MASTERED
            </p>
          </div>
          <div className="-rotate-2 rounded-none border-3 border-border bg-yellow px-3 py-2 font-mono text-label font-bold uppercase text-on-yellow shadow-hard-sm">
            7 DAY STREAK · 1 FREEZE
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ProgressBlock
            title="02 · PROBABILITY & ENTROPY"
            size="sm"
            counts={{ total: 5, mastered: 3, practiced: 1, read: 1, overdue: 0 }}
          />
          <ProgressBlock
            title="06 · ATTENTION MECHANISMS"
            size="sm"
            counts={{ total: 5, mastered: 2, practiced: 1, read: 1, overdue: 1 }}
          />
        </div>
      </div>

      {/* Right: SM-2 review queue + badges + CTA */}
      <div className="col-span-12 flex flex-col justify-between gap-6 p-4 sm:p-6 lg:col-span-6 lg:p-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-label font-bold uppercase text-ink">
              SPACED REPETITION + STICKERS
            </span>
            <Tag variant="overdue">1 DUE TODAY</Tag>
          </div>

          <div className="rounded-none border-3 border-border bg-paper p-4 shadow-hard-sm">
            <p className="font-mono text-label font-bold uppercase text-ink">
              DUE NOW · INTERVAL 3D
            </p>
            <p className="mt-1 font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              SCALED DOT-PRODUCT ATTENTION
            </p>
            <p className="mt-2 max-w-prose font-serif text-prose text-ink">
              Recall questions check 1, 3, 7, and 21 days after mastery. Miss a review window and
              the cell turns red until you pass again.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Tag variant="mastered">FIRST BLOOD</Tag>
            <Tag variant="practiced">WEEKLY CADENCE</Tag>
            <Tag variant="read">FIRST RUN</Tag>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="transition-interact focus-ring inline-flex min-h-[44px] items-center justify-center rounded-none border-3 border-border bg-yellow px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-on-yellow shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm"
          >
            OPEN YOUR DASHBOARD →
          </Link>
        </div>
      </div>
    </div>
  )
}
