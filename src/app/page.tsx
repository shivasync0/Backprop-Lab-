import Link from 'next/link'
import {
  DoodleAttentionMatrix,
  DoodleSpiral,
  RoughBox,
  RoughShapeBudgetProvider,
  RoughUnderline,
} from '@/components/drawing'
import { DashboardPreview } from '@/components/home/DashboardPreview'
import { LiveDemoFormula } from '@/components/home/LiveDemoFormula'
import { OnboardingWizard } from '@/components/home/OnboardingWizard'
import { FormulaMarquee, ReadableModeToggle, SectionHeader } from '@/components/layout'
import { ProgressBlock, Stamp, Tag } from '@/components/ui'

export default function HomePage() {
  return (
    <RoughShapeBudgetProvider>
      <main id="main" className="min-h-screen overflow-x-hidden bg-transparent text-ink">
        <div className="bg-paper/95 mx-auto max-w-7xl border-x-0 border-border xl:border-x-2">
          {/* ── HERO: ONE CLEAR PROMISE, ONE PRIMARY CTA, ATTENTION SKETCH ── */}
          <section
            aria-labelledby="hero-heading"
            className="grid grid-cols-12 border-b-2 border-border"
          >
            <div className="col-span-12 space-y-6 border-b-2 border-border p-4 sm:p-8 lg:col-span-8 lg:border-b-0 lg:border-r-2 lg:p-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-hand text-label font-bold text-pencil">
                  BACKPROP LAB {'//'} STUDY NOTEBOOK
                </span>
                <div className="flex flex-wrap gap-2">
                  <Tag variant="read">READ</Tag>
                  <Tag variant="practiced">PRACTICED</Tag>
                  <Tag variant="mastered">MASTERED</Tag>
                </div>
              </div>

              <div className="space-y-2">
                <h1
                  id="hero-heading"
                  className="font-display text-display tracking-heading text-ink"
                >
                  READ THE MATH. RUN IT.{' '}
                  <span className="relative inline-block">
                    PROVE IT.
                    <RoughUnderline
                      id="hero-prove-underline"
                      stroke="var(--color-yellow)"
                      strokeWidth={5}
                      animate
                      className="mt-0.5"
                    />
                  </span>
                </h1>
              </div>

              <p className="max-w-prose font-serif text-prose text-ink">
                Most engineers nod at an attention equation and move on. Backprop Lab pairs worked
                numbers, in-browser NumPy execution, and server-graded checks so only proven mastery
                turns green. No login wall to start.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/learn"
                  className="transition-interact focus-ring inline-flex min-h-[44px] items-center justify-center rounded-wobbly-sm border-2 border-border bg-yellow px-6 py-3 font-hand text-xl font-bold text-on-yellow shadow-hard hover:rotate-1 hover:shadow-hard-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  START LEARNING →
                </Link>
                <Link
                  href="/learn/attention-mechanisms/scaled-dot-product-attention"
                  className="focus-ring inline-flex min-h-[44px] items-center font-hand text-base font-bold text-ink underline underline-offset-4"
                >
                  OR JUMP TO ATTENTION →
                </Link>
              </div>
            </div>

            {/* Right notebook margin: hand-drawn attention matrix sketch + sample progress */}
            <div className="col-span-12 flex flex-col justify-between gap-5 p-4 sm:p-6 lg:col-span-4">
              <RoughBox id="hero-attention-sketch" className="bg-paper p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-hand text-label font-bold text-pencil">
                      NOTEBOOK SKETCH // ATTENTION
                    </p>
                    <p className="font-hand text-base font-bold text-ink">
                      SOFTMAX(QK^T / SQRT(D_K))
                    </p>
                  </div>
                  <Stamp status="READ" />
                </div>
                <div className="mt-3 flex items-center justify-center">
                  <DoodleAttentionMatrix />
                </div>
                <p className="mt-2 font-hand text-label text-pencil">
                  Each row sums to 1.0 across token keys.
                </p>
              </RoughBox>

              <div className="flex items-center justify-between gap-4">
                <ProgressBlock
                  title="SAMPLE PROGRESS"
                  size="sm"
                  counts={{ total: 9, mastered: 4, practiced: 2, read: 2, overdue: 1 }}
                />
                <DoodleSpiral className="hidden sm:block" />
              </div>
            </div>
          </section>

          {/* ── FORMULA MARQUEE ────────────────────────────────────────────── */}
          <FormulaMarquee />

          {/* ── 3-STEP SKIPPABLE ONBOARDING ──────────────────────────────── */}
          <section aria-label="Quick study setup" className="border-b-2 border-border py-2">
            <OnboardingWizard />
          </section>

          {/* ── LIVE DEMO FORMULA CARD ─────────────────────────────────────── */}
          <section
            id="live-demo"
            aria-labelledby="section-live-demo"
            className="border-b-2 border-border"
          >
            <SectionHeader
              number={1}
              id="section-live-demo"
              title="LIVE DEMO FORMULA"
              kicker="INTERACTIVE SOFTMAX // NUMERICALLY STABLE"
            />
            <LiveDemoFormula />
          </section>

          {/* ── DASHBOARD PREVIEW ──────────────────────────────────────────── */}
          <section
            id="dashboard-preview"
            aria-labelledby="section-dashboard-preview"
            className="border-b-2 border-border"
          >
            <SectionHeader
              number={2}
              id="section-dashboard-preview"
              title="YOUR STUDY DASHBOARD"
              kicker="PROGRESS BLOCKS · TALLY STREAKS · SM-2 QUEUE"
            />
            <DashboardPreview />
          </section>

          {/* ── NOTEBOOK FOOTER ────────────────────────────────────────────── */}
          <footer className="grid grid-cols-12 items-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
            <p className="col-span-12 font-hand text-label font-bold text-pencil lg:col-span-5">
              BACKPROP LAB {'//'} SERVER-GRADED MASTERY {'//'} ZERO TRACKERS
            </p>
            <nav
              aria-label="Footer links"
              className="col-span-12 flex flex-wrap items-center gap-3 lg:col-span-7 lg:justify-end"
            >
              <Link
                href="/changelog"
                className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
              >
                CHANGELOG
              </Link>
              <Link
                href="/feedback"
                className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
              >
                FEEDBACK
              </Link>
              <Link
                href="/privacy"
                className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
              >
                PRIVACY
              </Link>
              <Link
                href="/design"
                className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
              >
                /DESIGN
              </Link>
              <ReadableModeToggle compact />
            </nav>
          </footer>
        </div>
      </main>
    </RoughShapeBudgetProvider>
  )
}
