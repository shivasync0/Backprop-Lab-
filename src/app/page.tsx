import Link from 'next/link'
import { FormulaMarquee, SectionHeader } from '@/components/layout'
import { Card, ProgressBlock, Skeleton, Tag } from '@/components/ui'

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
                FORM BL-01 // REFERENCE EDITION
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
              BACKPROP LAB
            </h1>

            <p className="max-w-prose font-serif text-prose text-ink">
              An interactive mathematical reference for engineers building large language models and
              reinforcement-learning agents. Placeholder copy: every formula pairs concrete worked
              numbers with in-browser NumPy execution and server-verified mastery tracking.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/#tracks"
                className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-yellow px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-on-yellow shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm active:translate-x-[6px] active:translate-y-[6px] active:shadow-none"
              >
                EXPLORE TRACKS →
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
                20 FORMULAS // SPEC 01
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
            kicker="12-COLUMN INDEX // PLACEHOLDER"
          />

          <div className="grid grid-cols-12">
            <article className="col-span-12 space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase text-ink">TRACK A</span>
                <Tag variant="read">LLM CORE</Tag>
              </div>
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                ATTENTION &amp; LOGITS
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                Placeholder summary covering Softmax, Cross-Entropy, Scaled Dot-Product Attention,
                LayerNorm, and Rotary Embeddings in flat, unrotated prose.
              </p>
              <Skeleton label="Placeholder track A formula list" className="h-12 w-full" />
            </article>

            <article className="col-span-12 space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase text-ink">TRACK B</span>
                <Tag variant="practiced">RL AGENTS</Tag>
              </div>
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                VALUE &amp; POLICY
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                Placeholder summary covering Bellman Optimality, TD Error, Advantage Estimation,
                REINFORCE, and PPO Clipped Objectives for policy optimization.
              </p>
              <Skeleton label="Placeholder track B formula list" className="h-12 w-full" />
            </article>

            <article className="col-span-12 space-y-4 p-4 sm:p-6 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-label font-bold uppercase text-ink">TRACK C</span>
                <Tag variant="mastered">SHARED MATH</Tag>
              </div>
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                DIVERGENCE &amp; NORM
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                Placeholder summary covering KL Divergence, Entropy, AdamW updates, and gradient
                clipping shared across pre-training and RLHF pipelines.
              </p>
              <Skeleton label="Placeholder track C formula list" className="h-12 w-full" />
            </article>
          </div>
        </section>

        {/* ── BAND 3: SECTION 02 — SEVEN-PART FORMULA ANATOMY ────────────────── */}
        <section aria-labelledby="section-anatomy" className="border-b-3 border-border">
          <SectionHeader
            number={2}
            id="section-anatomy"
            title="FORMULA BLUEPRINT"
            kicker="7 REQUIRED SECTIONS // PLACEHOLDER"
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
                  SPECIFICATION // STATIC + INTERACTIVE
                </p>
                <p className="max-w-prose font-serif text-prose text-ink">
                  Every formula entry renders its equation, plain-English intuition, worked numeric
                  walkthrough, and citation statically at build time. Prose containers stay flat and
                  quiet at 68ch max width with zero rotation or visual noise.
                </p>
              </div>

              <Card>
                <p className="font-mono text-label font-bold uppercase text-ink">
                  PREVIEW PLACEHOLDER · KATEX + PYODIDE WORKER
                </p>
                <div className="mt-3 space-y-3">
                  <Skeleton label="Equation block placeholder" className="h-14 w-full" />
                  <Skeleton label="NumPy snippet placeholder" className="h-24 w-full" />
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
            kicker="SERVER-GRADED MASTERY // PLACEHOLDER"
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
                Placeholder copy: quiz submissions are graded exclusively on the server and
                persisted with Postgres Row-Level Security. Each passed 3-question check schedules
                the next review interval automatically using SuperMemo 2.
              </p>
            </div>

            <div className="col-span-12 flex flex-col justify-between gap-6 p-4 sm:p-6 lg:col-span-6 lg:p-8">
              <ProgressBlock
                title="ROADMAP PROGRESS MATRIX"
                size="md"
                counts={{ total: 16, mastered: 6, practiced: 4, read: 3, overdue: 1 }}
              />
              <p className="max-w-prose font-serif text-prose text-ink">
                Placeholder copy: roadmap blocks aggregate mastered, practiced, read, and overdue
                states across all 20 planned formulas.
              </p>
            </div>
          </div>
        </section>

        {/* ── BAND 5: COLOPHON FOOTER ────────────────────────────────────────── */}
        <footer className="grid grid-cols-12 items-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <p className="col-span-12 font-mono text-label uppercase text-ink sm:col-span-8">
            BACKPROP LAB // SKELETON BUILD // NO THIRD-PARTY TRACKERS // WCAG AA
          </p>
          <div className="col-span-12 sm:col-span-4 sm:text-right">
            <Link
              href="/design"
              className="focus-ring font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              INSPECT /DESIGN →
            </Link>
          </div>
        </footer>
      </div>
    </main>
  )
}
