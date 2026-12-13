import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { OptInLeaderboardPanel } from '@/components/leaderboard'
import { ReviewQueue } from '@/components/review'
import { ProgressBlock, SupportLink, Tag, TallyStreak } from '@/components/ui'
import { shouldShowDashboardSupportCard } from '@/lib/support'
import type { DashboardData, EarnedBadgeItem } from '@/lib/server/dashboard-service'
import { cn } from '@/lib/utils'
import { ActivityHeatmap } from './ActivityHeatmap'

export interface DashboardControlPanelProps {
  data: DashboardData
}

const STICKER_STYLES = [
  'bg-yellow text-on-yellow -rotate-2',
  'bg-green text-on-green rotate-2',
  'bg-blue text-on-blue -rotate-1',
] as const

function BadgeStickerCard({ badge, index }: { badge: EarnedBadgeItem; index: number }) {
  const stickerStyle = STICKER_STYLES[index % STICKER_STYLES.length]!
  return (
    <div
      data-testid="earned-badge-sticker"
      className="space-y-2 rounded-none border-3 border-border bg-paper p-3"
    >
      {/* Rotated sticker holds stamp label only; description below stays flat 0deg */}
      <div
        className={cn(
          'inline-block rounded-none border-3 border-border px-3 py-1.5 font-heading text-sm font-bold uppercase tracking-heading shadow-hard-sm',
          stickerStyle
        )}
      >
        ★ {badge.name}
      </div>
      <p className="font-serif text-prose text-ink">{badge.description}</p>
      <span className="block font-mono text-label uppercase text-ink">
        EARNED {badge.awardedAt.slice(0, 10)}
      </span>
    </div>
  )
}

/**
 * Neo-brutalist learner control panel for `/dashboard`.
 */
export function DashboardControlPanel({ data }: DashboardControlPanelProps) {
  const {
    mastery,
    continueSelection,
    nextBestFormula,
    sections,
    heatmap,
    streak,
    dueReviews,
    earnedBadges,
  } = data

  const nothingReadYet = !continueSelection.hasAnyProgress

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* ── BAND 0: GIANT 10REM MASTERY HEADLINE + CONTINUE / NEXT BEST SLABS ── */}
        <section
          aria-labelledby="dashboard-headline"
          className="grid grid-cols-12 border-b-3 border-border"
        >
          {/* Left: Giant 10rem uppercase counter + honest mastery statement */}
          <div className="col-span-12 flex min-h-[480px] flex-col justify-between gap-6 border-b-3 border-border p-4 sm:min-h-[380px] sm:p-8 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-label font-bold uppercase text-ink">
                  CONTROL PANEL // LEARNING STATE TELEMETRY
                </span>
                <Link
                  href="/settings"
                  className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
                >
                  PUBLIC PROFILE SETTINGS →
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                <Tag variant="mastered">{mastery.mastered} MASTERED</Tag>
                <Tag variant="practiced">{mastery.practiced} PRACTICED</Tag>
                <Tag variant="read">{mastery.read} READ</Tag>
                <Tag variant="default">{mastery.unseen} UNSEEN</Tag>
              </div>
            </div>

            <div className="space-y-4">
              <h1
                id="dashboard-headline"
                data-testid="dashboard-mastery-headline"
                className="font-heading text-[3.5rem] font-bold uppercase leading-[0.9] tracking-[-0.04em] text-ink sm:text-[6.5rem] lg:text-[10rem]"
              >
                {mastery.mastered} / {mastery.total}
              </h1>
              <p className="font-mono text-label font-bold uppercase text-ink">
                FORMULAS MASTERED OUT OF {mastery.total} IN CURRICULUM
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t-3 border-border pt-4">
              <p
                data-testid="honest-mastery-note"
                className="max-w-prose font-serif text-prose text-ink"
              >
                Mastered requires passing the check (at least 2 of 3 questions graded server-side),
                so progress is honest.
              </p>

              {nothingReadYet && (
                <Link
                  href="/learn/attention-mechanisms/scaled-dot-product-attention"
                  data-testid="empty-start-cta"
                  className="focus-ring inline-flex min-h-[44px] items-center rounded-wobbly-sm border-2 border-border bg-yellow px-3 py-1.5 font-hand text-label font-bold text-on-yellow shadow-hard-sm"
                >
                  NOTHING READ YET. START WITH ATTENTION.
                </Link>
              )}
            </div>
          </div>

          {/* Left Slab: Continue where you left off (Large Yellow Slab) */}
          <div
            data-testid="continue-slab"
            className="col-span-12 flex flex-col justify-between gap-5 border-b-3 border-border bg-yellow p-6 text-on-yellow lg:col-span-6 lg:border-b-0 lg:border-r-3 lg:p-8"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase">
                  CONTINUE WHERE YOU LEFT OFF
                </span>
                <span className="rounded-none border-2 border-border bg-paper px-2 py-0.5 font-mono text-label font-bold uppercase text-ink">
                  {continueSelection.mode === 'resume'
                    ? `LAST ${(continueSelection.status ?? 'READ').toUpperCase()}`
                    : continueSelection.mode === 'start'
                      ? 'FIRST UNSEEN'
                      : 'COMPLETE'}
                </span>
              </div>

              {nothingReadYet && (
                <p className="font-mono text-label font-bold uppercase">
                  NOTHING READ YET. START WITH ATTENTION.
                </p>
              )}

              {continueSelection.formula ? (
                <div className="space-y-2">
                  <h2 className="font-heading text-h2 font-bold uppercase tracking-heading">
                    {continueSelection.formula.title}
                  </h2>
                  <p className="font-mono text-label font-bold uppercase">
                    {String(continueSelection.formula.sectionNumber).padStart(2, '0')} ·{' '}
                    {continueSelection.formula.sectionTitle} · DIFFICULTY{' '}
                    {continueSelection.formula.difficulty}/3 ·{' '}
                    {continueSelection.formula.estMinutes} MIN
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h2 className="font-heading text-h2 font-bold uppercase tracking-heading">
                    NOTHING HALF-FINISHED
                  </h2>
                  <p className="font-mono text-label font-bold uppercase">
                    ZERO FORMULAS STUCK AT READ OR PRACTICED. CLEAR DUE REVIEWS OR START THE NEXT
                    FORMULA.
                  </p>
                </div>
              )}
            </div>

            <div>
              {continueSelection.formula ? (
                <Link
                  href={`/learn/${continueSelection.formula.section}/${continueSelection.formula.id}`}
                  className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-ink shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm"
                >
                  {continueSelection.mode === 'resume' ? 'RESUME FORMULA →' : 'OPEN FORMULA →'}
                </Link>
              ) : (
                <Link
                  href="/review"
                  className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-ink shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm"
                >
                  OPEN REVIEW QUEUE →
                </Link>
              )}
            </div>
          </div>

          {/* Right Slab: Next best formula (Large Blue Slab) */}
          <div
            data-testid="next-best-slab"
            className="col-span-12 flex flex-col justify-between gap-5 bg-blue p-6 text-on-blue lg:col-span-6 lg:p-8"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase">NEXT BEST FORMULA</span>
                <span className="rounded-none border-2 border-border bg-paper px-2 py-0.5 font-mono text-label font-bold uppercase text-ink">
                  PREREQUISITES MET
                </span>
              </div>

              {nextBestFormula ? (
                <div className="space-y-2">
                  <h2 className="font-heading text-h2 font-bold uppercase tracking-heading">
                    {nextBestFormula.title}
                  </h2>
                  <p className="font-mono text-label font-bold uppercase">
                    {String(nextBestFormula.sectionNumber).padStart(2, '0')} ·{' '}
                    {nextBestFormula.sectionTitle} · ORDER {nextBestFormula.order} · DIFFICULTY{' '}
                    {nextBestFormula.difficulty}/3
                  </p>
                  <p className="font-mono text-label uppercase">
                    {nextBestFormula.prerequisites.length === 0
                      ? 'ZERO PREREQUISITES REQUIRED'
                      : `${nextBestFormula.prerequisites.length} PREREQUISITE(S) MASTERED`}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h2 className="font-heading text-h2 font-bold uppercase tracking-heading">
                    NOTHING UNLOCKED YET
                  </h2>
                  <p className="font-mono text-label font-bold uppercase">
                    FINISH READING IN-PROGRESS FORMULAS OR PASS MISSING PREREQUISITES ON THE LEFT TO
                    UNLOCK MORE.
                  </p>
                </div>
              )}
            </div>

            <div>
              {nextBestFormula ? (
                <Link
                  href={`/learn/${nextBestFormula.section}/${nextBestFormula.id}`}
                  className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-ink shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm"
                >
                  START NEXT BEST →
                </Link>
              ) : (
                <Link
                  href="/learn"
                  className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-ink shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm"
                >
                  BROWSE CURRICULUM →
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ── BAND 1: 20 SECTIONS GRID OF PROGRESSBLOCKS + LEGEND ─────────────── */}
        {shouldShowDashboardSupportCard(mastery.mastered) && (
          <div className="border-b-3 border-border p-4 sm:p-6">
            <SupportLink variant="card" placement="dashboard" labelVariant="lighter" />
          </div>
        )}
        <section aria-labelledby="section-grid-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="section-grid-heading"
            title="20-SECTION PROGRESS MATRIX"
            kicker="PROGRESSBLOCKS // MASTERED · PRACTICED · READ"
          />

          <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            {/* Explicit color legend */}
            <div
              data-testid="dashboard-legend"
              className="flex flex-wrap items-center gap-3 border-3 border-border bg-paper p-3"
            >
              <span className="font-mono text-label font-bold uppercase text-ink">LEGEND:</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-label font-bold uppercase text-ink">
                <span className="inline-block h-4 w-4 border-2 border-border bg-green" />
                MASTERED
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-label font-bold uppercase text-ink">
                <span className="inline-block h-4 w-4 border-2 border-border bg-blue" />
                PRACTICED
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-label font-bold uppercase text-ink">
                <span className="inline-block h-4 w-4 border-2 border-border bg-yellow" />
                READ
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-label font-bold uppercase text-ink">
                <span className="inline-block h-4 w-4 border-2 border-border bg-paper" />
                UNSEEN
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-label font-bold uppercase text-ink">
                <span className="inline-block h-4 w-4 border-2 border-border bg-red" />
                DUE / DECAYED
              </span>
            </div>

            {/* Winding SVG study trail path across all 20 stops */}
            <div aria-hidden="true" className="mb-4 overflow-hidden">
              <svg viewBox="0 0 800 36" fill="none" className="h-7 w-full text-pencil">
                <path
                  d="M8 18 Q 100 4, 200 18 T 400 18 T 600 18 T 792 18"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {sections.map(({ section, cells, counts }) => (
                <Link
                  key={section.id}
                  href={`/learn/${section.id}`}
                  data-testid="section-progress-card"
                  data-section-id={section.id}
                  className="transition-interact focus-ring flex min-h-[15rem] flex-col justify-between gap-3 rounded-wobbly border-2 border-border bg-paper p-4 shadow-hard hover:rotate-[0.5deg] hover:shadow-hard-sm sm:aspect-square"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-label font-bold uppercase text-ink">
                        {section.paddedNumber} · {section.track.toUpperCase()}
                      </span>
                      <span className="font-mono text-label font-bold uppercase text-ink">
                        {counts.mastered}/{counts.total}
                      </span>
                    </div>
                    <h3 className="font-heading text-lg font-bold uppercase tracking-heading text-ink">
                      {section.title}
                    </h3>
                  </div>

                  <ProgressBlock
                    size="sm"
                    cells={cells.length > 0 ? cells : ['empty']}
                    label={
                      counts.total > 0
                        ? `${counts.mastered}/${counts.total} MASTERED`
                        : '0 AUTHORED YET'
                    }
                  />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── BAND 2: 52-WEEK ACTIVITY HEATMAP & STREAK COUNTER ──────────────── */}
        <section aria-labelledby="section-activity-heading" className="border-b-3 border-border">
          <SectionHeader
            number={2}
            id="section-activity-heading"
            title="ACTIVITY & STREAK"
            kicker="52-WEEK TIMEZONE HEATMAP // DAILY STREAK"
          />

          <div className="grid grid-cols-12">
            <div className="col-span-12 border-b-3 border-border p-4 sm:p-6 lg:col-span-9 lg:border-b-0 lg:border-r-3 lg:p-8">
              <ActivityHeatmap heatmap={heatmap} />
            </div>

            {/* Streak counter: big stamped number with mono label DAYS */}
            <div
              data-testid="streak-panel"
              className="col-span-12 flex flex-col justify-between gap-5 p-4 sm:p-6 lg:col-span-3 lg:p-8"
            >
              <span className="font-mono text-label font-bold uppercase text-ink">
                STUDY STREAK
              </span>

              <div data-testid="streak-stamp" className="space-y-3">
                <TallyStreak days={streak.current} freezes={streak.freezesAvailable} />
                <div className="inline-flex items-baseline gap-2 font-hand text-label font-bold text-ink">
                  <span data-testid="streak-days-value">{streak.current}</span>
                  <span>DAYS CURRENT</span>
                </div>
              </div>

              <dl className="divide-y-3 divide-border border-3 border-border">
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <dt className="font-mono text-label font-bold uppercase text-ink">LONGEST</dt>
                  <dd className="font-mono text-label font-bold uppercase text-ink">
                    {streak.longest} DAYS
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <dt className="font-mono text-label font-bold uppercase text-ink">FREEZES</dt>
                  <dd className="font-mono text-label font-bold uppercase text-ink">
                    {streak.freezesAvailable} READY
                  </dd>
                </div>
              </dl>

              {streak.current === 0 && (
                <p className="font-mono text-label uppercase text-ink">
                  0 DAYS ON THE CLOCK. READ A FORMULA, RUN CODE, OR PASS A CHECK TODAY.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ── BAND 3: DUE FOR REVIEW QUEUE & EARNED BADGES ───────────────────── */}
        <section aria-labelledby="section-reviews-badges-heading">
          <SectionHeader
            number={3}
            id="section-reviews-badges-heading"
            title="REVIEWS & BADGES"
            kicker="SPACED REPETITION QUEUE // EARNED STICKERS"
          />

          <div className="grid grid-cols-12">
            {/* Due for review queue */}
            <div className="col-span-12 space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-8 lg:border-b-0 lg:border-r-3 lg:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  DUE FOR REVIEW
                </h3>
                <Link
                  href="/review"
                  className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline-offset-4 hover:underline"
                >
                  OPEN FULL QUEUE →
                </Link>
              </div>
              <ReviewQueue initialDue={dueReviews} />
            </div>

            {/* Earned badges as sticker shapes */}
            <div
              data-testid="badges-panel"
              className="col-span-12 space-y-4 p-4 sm:p-6 lg:col-span-4 lg:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  EARNED BADGES
                </h3>
                <Tag variant={earnedBadges.length > 0 ? 'mastered' : 'default'}>
                  {earnedBadges.length} EARNED
                </Tag>
              </div>

              {earnedBadges.length === 0 ? (
                <div
                  data-testid="badges-empty-state"
                  className="space-y-3 rounded-none border-3 border-border bg-paper p-5"
                >
                  <p className="font-mono text-label font-bold uppercase text-ink">
                    NO BADGES YET.
                  </p>
                  <p className="max-w-prose font-serif text-prose text-ink">
                    Reading, running code, and passing checks earn stickers. Open a formula and
                    finish step one.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {earnedBadges.map((badge, index) => (
                    <BadgeStickerCard key={badge.id} badge={badge} index={index} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ── BAND 4: OPT-IN LEADERBOARD (HIDDEN BY DEFAULT) ─────────────── */}
        <section
          aria-labelledby="dashboard-leaderboard-heading"
          className="border-t-3 border-border p-4 sm:p-6 lg:p-8"
        >
          <OptInLeaderboardPanel />
        </section>
      </div>
    </main>
  )
}
