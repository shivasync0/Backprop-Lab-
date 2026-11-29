import Link from 'next/link'
import { DashboardPreview } from '@/components/home/DashboardPreview'
import { LiveDemoFormula } from '@/components/home/LiveDemoFormula'
import { FormulaMarquee, ReadableModeToggle, SectionHeader } from '@/components/layout'
import { Card, ProgressBlock, Tag } from '@/components/ui'

const BLUEPRINT_STEPS = [
  { index: '01', label: 'KATEX EQUATION BLOCK' },
  { index: '02', label: 'PLAIN-ENGLISH EXPLANATION' },
  { index: '03', label: 'WHERE A MODEL USES IT' },
  { index: '04', label: 'WORKED NUMERIC EXAMPLE' },
  { index: '05', label: 'IN-BROWSER NUMPY (PYODIDE)' },
  { index: '06', label: 'SOURCE PAPER CITATION' },
  { index: '07', label: '3-QUESTION MASTERY CHECK' },
]

export default function HomePage() {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* ── BAND 0: ASYMMETRIC 12-COLUMN HERO ──────────────────────────────── */}
        <section
          aria-labelledby="hero-heading"
          className="grid grid-cols-12 border-b-3 border-border"
        >
          {/* Left primary reading area — flat and quiet */}
          <div className="col-span-12 space-y-6 border-b-3 border-border p-4 sm:p-8 lg:col-span-8 lg:border-b-0 lg:border-r-3 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-label font-bold uppercase text-ink">
                BACKPROP LAB {'//'} FORM BL-01
              </span>
              <div className="flex flex-wrap gap-2">
                <Tag variant="read">READ</Tag>
                <Tag variant="practiced">PRACTICED</Tag>
                <Tag variant="mastered">MASTERED</Tag>
              </div>
            </div>

            <h1
              id="hero-heading"
              className="font-heading text-display font-bold uppercase tracking-heading text-ink"
            >
              READ THE MATH. RUN IT. PROVE IT.
            </h1>

            <p className="max-w-prose font-serif text-prose text-ink">
              Most engineers nod at an attention equation and move on. Backprop Lab pairs worked
              numbers, in-browser NumPy execution, and server-graded checks so only proven mastery
              turns green. Start with Attention or pick a live section below.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/learn"
                className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-yellow px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-on-yellow shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm active:translate-x-[6px] active:translate-y-[6px] active:shadow-none"
              >
                START LEARNING →
              </Link>
              <Link
                href="/design"
                className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-ink shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm active:translate-x-[6px] active:translate-y-[6px] active:shadow-none"
              >
                STYLE SPEC
              </Link>
            </div>
          </div>

          {/* Right rail — printed metadata + single -3deg decorative sticker */}
          <div className="col-span-12 flex flex-col justify-between bg-paper lg:col-span-4">
            <dl className="divide-y-3 divide-border border-b-3 border-border">
              <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6">
                <dt className="font-mono text-label font-bold uppercase text-ink">CURRICULUM</dt>
                <dd className="font-mono text-label uppercase text-ink">LLM · RL · SHARED</dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6">
                <dt className="font-mono text-label font-bold uppercase text-ink">RUNTIME</dt>
                <dd className="font-mono text-label uppercase text-ink">PYODIDE WORKER</dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6">
                <dt className="font-mono text-label font-bold uppercase text-ink">SCHEDULER</dt>
                <dd className="font-mono text-label uppercase text-ink">SM-2 QUEUE</dd>
              </div>
            </dl>

            {/* Decorative sticker rotated -3deg (no reading prose inside) */}
            <div className="flex items-center justify-center overflow-hidden border-b-3 border-border px-4 py-7">
              <div
                aria-hidden="true"
                data-testid="hero-sticker"
                className="-rotate-3 rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-base font-bold uppercase tracking-heading text-on-yellow shadow-hard"
              >
                20 SECTIONS {'//'} PASS 2 OF 3
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <ProgressBlock
                title="SAMPLE PROGRESS"
                size="sm"
                counts={{ total: 9, mastered: 4, practiced: 2, read: 2, overdue: 1 }}
              />
            </div>
          </div>
        </section>

        {/* ── BAND 1: FORMULA TICKER MARQUEE ─────────────────────────────────── */}
        <FormulaMarquee />

        {/* ── BAND 2: SECTION 01 — FORMULA TRACKS ────────────────────────────── */}
        <section id="tracks" aria-labelledby="section-tracks" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="section-tracks"
            title="FORMULA TRACKS"
            kicker="20 SECTIONS // LLM · RL · SHARED MATH"
          />

          <div className="grid grid-cols-12">
            <article className="col-span-12 flex flex-col justify-between space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r-3">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-label font-bold uppercase text-ink">TRACK A</span>
                  <Tag variant="read">LLM CORE</Tag>
                </div>
                <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  ATTENTION &amp; LOGITS
                </h3>
                <p className="max-w-prose font-serif text-prose text-ink">
                  Scaled Dot-Product Attention, Softmax, LayerNorm, and Rotary Embeddings. Read the
                  equation, run the NumPy example, then pass the check.
                </p>
              </div>
              <Link
                href="/learn/attention-mechanisms"
                className="focus-ring inline-flex min-h-[44px] w-fit items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
              >
                START WITH ATTENTION →
              </Link>
            </article>

            <article className="col-span-12 flex flex-col justify-between space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r-3">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-label font-bold uppercase text-ink">TRACK B</span>
                  <Tag variant="practiced">RL AGENTS</Tag>
                </div>
                <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  VALUE &amp; POLICY
                </h3>
                <p className="max-w-prose font-serif text-prose text-ink">
                  Bellman Optimality, TD Error, Advantage Estimation, REINFORCE, and PPO Clipped
                  Objectives. No hand-waving over discount factors or signs.
                </p>
              </div>
              <Link
                href="/learn/mdp-and-bellman"
                className="focus-ring inline-flex min-h-[44px] w-fit items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
              >
                OPEN RL FOUNDATIONS →
              </Link>
            </article>

            <article className="col-span-12 flex flex-col justify-between space-y-4 p-4 sm:p-6 lg:col-span-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-label font-bold uppercase text-ink">TRACK C</span>
                  <Tag variant="mastered">SHARED MATH</Tag>
                </div>
                <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  DIVERGENCE &amp; NORM
                </h3>
                <p className="max-w-prose font-serif text-prose text-ink">
                  Cross-Entropy, KL Divergence, Entropy, AdamW updates, and gradient clipping shared
                  across pre-training and RLHF pipelines.
                </p>
              </div>
              <Link
                href="/learn/probability-and-entropy"
                className="focus-ring inline-flex min-h-[44px] w-fit items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
              >
                OPEN PROBABILITY &amp; ENTROPY →
              </Link>
            </article>
          </div>
        </section>

        {/* ── BAND 3: SECTION 02 — SEVEN-PART FORMULA ANATOMY ────────────────── */}
        <section aria-labelledby="section-anatomy" className="border-b-3 border-border">
          <SectionHeader
            number={2}
            id="section-anatomy"
            title="FORMULA BLUEPRINT"
            kicker="7 REQUIRED PARTS // NO SKIPPED STEPS"
          />

          <div className="grid grid-cols-12">
            <div className="col-span-12 border-b-3 border-border lg:col-span-5 lg:border-b-0 lg:border-r-3">
              <ol className="divide-y-3 divide-border">
                {BLUEPRINT_STEPS.map((step) => (
                  <li key={step.index} className="flex items-center gap-4 px-4 py-3.5 sm:px-6">
                    <span className="font-mono text-label font-bold uppercase text-ink">
                      {step.index}
                    </span>
                    <span className="font-heading text-base font-bold uppercase tracking-heading text-ink">
                      {step.label}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="col-span-12 space-y-6 p-4 sm:p-6 lg:col-span-7 lg:p-8">
              <div className="space-y-3">
                <p className="font-mono text-label font-bold uppercase text-ink">
                  BUILT FOR PROOF // NOT SKIMMING
                </p>
                <p className="max-w-prose font-serif text-prose text-ink">
                  Every formula ships with verified KaTeX math, two sentences of intuition, real
                  arithmetic, an editable in-browser Pyodide NumPy snippet, and source papers. Prose
                  stays flat at 68ch so nothing distracts from the symbols.
                </p>
              </div>

              <Card>
                <p className="font-mono text-label font-bold uppercase text-ink">
                  KATEX + PYODIDE WORKER // NO SERVER SHELL
                </p>
                <div className="mt-3 space-y-3 border-t-3 border-border pt-3 font-mono text-sm text-ink">
                  <p className="font-bold">
                    z = [2.0, 1.0, 0.1] -&gt; softmax(z) = [0.659, 0.242, 0.099]
                  </p>
                  <p>RUN PYTHON IN YOUR BROWSER. NEXT: PASS 2 OF 3 CHECK QUESTIONS.</p>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* ── BAND 4: SECTION 03 — LEARNING & REVIEW ENGINE ──────────────────── */}
        <section aria-labelledby="section-engine" className="border-b-3 border-border">
          <SectionHeader
            number={3}
            id="section-engine"
            title="LEARNING ENGINE"
            kicker="HONEST PROGRESS // SERVER-GRADED MASTERY"
          />

          <div className="grid grid-cols-12">
            <div className="col-span-12 space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-6 lg:border-b-0 lg:border-r-3 lg:p-8">
              <div className="flex flex-wrap gap-2">
                <Tag variant="read">01 READ</Tag>
                <Tag variant="practiced">02 PRACTICED</Tag>
                <Tag variant="mastered">03 MASTERED</Tag>
                <Tag variant="overdue">04 DUE</Tag>
              </div>
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                SERVER-ONLY MASTERY &amp; SM-2 QUEUE
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                Scrolling down marks a formula READ. Running NumPy marks it PRACTICED. Neither one
                grants MASTERY. Pass 2 of 3 questions on the server check to earn green and start 1,
                3, 7, and 21 day reviews.
              </p>
            </div>

            <div className="col-span-12 flex flex-col justify-between gap-6 p-4 sm:p-6 lg:col-span-6 lg:p-8">
              <ProgressBlock
                title="ROADMAP PROGRESS MATRIX"
                size="md"
                counts={{ total: 16, mastered: 6, practiced: 4, read: 3, overdue: 1 }}
              />
              <p className="max-w-prose font-serif text-prose text-ink">
                One cell per formula across 20 sections. Check your dashboard daily, answer what is
                due, and open the next formula once prerequisites are mastered.
              </p>
            </div>
          </div>
        </section>

        {/* ── BAND 4B: SECTION 04 — LIVE DEMO FORMULA ────────────────────────── */}
        <section
          id="live-demo"
          aria-labelledby="section-live-demo"
          className="border-b-3 border-border"
        >
          <SectionHeader
            number={4}
            id="section-live-demo"
            title="LIVE DEMO FORMULA"
            kicker="INTERACTIVE SOFTMAX // NUMERICALLY STABLE"
          />
          <LiveDemoFormula />
        </section>

        {/* ── BAND 4C: SECTION 05 — DASHBOARD PREVIEW ────────────────────────── */}
        <section
          id="dashboard-preview"
          aria-labelledby="section-dashboard-preview"
          className="border-b-3 border-border"
        >
          <SectionHeader
            number={5}
            id="section-dashboard-preview"
            title="DASHBOARD PREVIEW"
            kicker="PROGRESS BLOCKS · STREAKS · SM-2 QUEUE"
          />
          <DashboardPreview />
        </section>

        {/* ── BAND 5: COLOPHON FOOTER ────────────────────────────────────────── */}
        <footer className="grid grid-cols-12 items-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <p className="col-span-12 font-mono text-label uppercase text-ink lg:col-span-6">
            BACKPROP LAB {'//'} SERVER-GRADED MASTERY {'//'} NO THIRD-PARTY TRACKERS {'//'} WCAG AA
          </p>
          <nav
            aria-label="Footer links"
            className="col-span-12 flex flex-wrap items-center gap-4 lg:col-span-6 lg:justify-end"
          >
            <Link
              href="/changelog"
              className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              CHANGELOG
            </Link>
            <Link
              href="/feedback"
              className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              FEEDBACK
            </Link>
            <Link
              href="/privacy"
              className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              PRIVACY
            </Link>
            <Link
              href="/design"
              className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              INSPECT /DESIGN →
            </Link>
            <ReadableModeToggle compact />
          </nav>
        </footer>
      </div>
    </main>
  )
}
