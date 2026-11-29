import type { Metadata } from 'next'
import Link from 'next/link'
import { Tag } from '@/components/ui'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import type { SectionTrack } from '@/types'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Learn — 20 Formula Sections',
  description:
    'Browse all 20 LLM and reinforcement-learning math sections in Backprop Lab with difficulty tiers and time estimates.',
  openGraph: {
    title: 'Learn — 20 Formula Sections | Backprop Lab',
    description:
      'Browse all 20 LLM and reinforcement-learning math sections in Backprop Lab with difficulty tiers and time estimates.',
    url: '/learn',
    type: 'website',
    siteName: 'Backprop Lab',
  },
}

const TRACK_TAG_VARIANT: Record<SectionTrack, 'read' | 'practiced' | 'default'> = {
  llm: 'read',
  rl: 'practiced',
  shared: 'default',
}

export default function LearnIndexPage() {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* Header Band */}
        <header className="border-b-3 border-border p-4 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-label font-bold uppercase text-ink">
              CURRICULUM INDEX // 01–20
            </span>
            <div className="flex flex-wrap gap-2">
              <Tag variant="default">20 SECTIONS</Tag>
              <Tag variant="mastered">{FORMULAS_INDEX.length} FORMULAS LIVE</Tag>
            </div>
          </div>

          <h1 className="mt-4 font-heading text-display font-bold uppercase tracking-heading text-ink">
            LEARN
          </h1>

          <p className="mt-4 max-w-prose font-serif text-prose text-ink">
            Twenty structured sections spanning tensor norms, transformer attention, and
            reinforcement-learning policy optimization. Select any section to inspect its formulas.
          </p>
        </header>

        {/* 20-Section Printed-Form Grid */}
        <section aria-label="All 20 curriculum sections">
          <div className="grid grid-cols-12 border-l-3 border-border">
            {SECTIONS_INDEX.map((section) => (
              <article
                key={section.id}
                data-section-card={section.id}
                className="col-span-12 flex flex-col justify-between border-b-3 border-r-3 border-border bg-paper p-4 sm:p-6 md:col-span-6 lg:col-span-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className="section-numeral text-5xl leading-none sm:text-6xl"
                    >
                      {section.paddedNumber}
                    </span>
                    <Tag variant={TRACK_TAG_VARIANT[section.track]}>
                      {section.track.toUpperCase()}
                    </Tag>
                  </div>

                  <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                    <Link
                      href={`/learn/${section.id}`}
                      className="focus-ring inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
                    >
                      {section.title}
                    </Link>
                  </h2>

                  <p className="max-w-prose font-serif text-prose text-ink">
                    {section.description}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t-3 border-border pt-3">
                  <span className="font-mono text-label font-bold uppercase text-ink">
                    {section.formulaCount} {section.formulaCount === 1 ? 'FORMULA' : 'FORMULAS'}
                  </span>
                  <span className="font-mono text-label uppercase text-ink">
                    {section.totalEstMinutes} MIN
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
