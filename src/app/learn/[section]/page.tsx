import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SectionHeader } from '@/components/layout'
import { Card, Skeleton, Tag } from '@/components/ui'
import { getAllSectionParams } from '@/lib/formula-content'
import { FORMULAS_BY_ID, SECTIONS_BY_ID } from '@/lib/generated'
import type { SectionId, SectionTrack } from '@/types'

export const dynamicParams = false

interface SectionPageProps {
  params: { section: string }
}

const TRACK_TAG_VARIANT: Record<SectionTrack, 'read' | 'practiced' | 'default'> = {
  llm: 'read',
  rl: 'practiced',
  shared: 'default',
}

export function generateStaticParams() {
  return getAllSectionParams()
}

export function generateMetadata({ params }: SectionPageProps): Metadata {
  const section = SECTIONS_BY_ID[params.section as SectionId]
  if (!section) return {}

  const title = `${section.paddedNumber} ${section.title}`
  const description = `${section.description} (${section.formulaCount} formula${section.formulaCount === 1 ? '' : 's'}).`

  return {
    title,
    description,
    alternates: {
      canonical: `/learn/${section.id}`,
    },
    openGraph: {
      title: `${title} | Backprop Lab`,
      description,
      url: `/learn/${section.id}`,
      type: 'website',
      siteName: 'Backprop Lab',
    },
    twitter: {
      card: 'summary',
      title: `${title} | Backprop Lab`,
      description,
    },
  }
}

export default function SectionPage({ params }: SectionPageProps) {
  const section = SECTIONS_BY_ID[params.section as SectionId]
  if (!section) {
    notFound()
  }

  const formulas = section.formulaIds
    .map((id) => FORMULAS_BY_ID[id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item))

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* Breadcrumb Bar */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center justify-between gap-2 border-b-3 border-border px-4 py-3 sm:px-6 lg:px-8"
        >
          <Link
            href="/learn"
            className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline-offset-4 hover:underline"
          >
            ← ALL 20 SECTIONS
          </Link>
          <span className="font-mono text-label uppercase text-ink">
            SECTION {section.paddedNumber} {'//'} {section.track.toUpperCase()}
          </span>
        </nav>

        {/* Oversized Section Header (01–20) */}
        <SectionHeader
          number={section.number}
          title={section.title}
          kicker={`TRACK: ${section.track.toUpperCase()} · ${section.formulaCount} ${
            section.formulaCount === 1 ? 'FORMULA' : 'FORMULAS'
          }`}
        />

        {/* Section Overview */}
        <div className="grid grid-cols-12 border-b-3 border-border">
          <div className="col-span-12 space-y-4 border-b-3 border-border p-4 sm:p-6 lg:col-span-8 lg:border-b-0 lg:border-r-3">
            <h1 className="sr-only">
              {section.paddedNumber} {section.title}
            </h1>
            <p className="max-w-prose font-serif text-prose text-ink">{section.description}</p>
          </div>
          <div className="col-span-12 flex flex-wrap items-center gap-2 p-4 sm:p-6 lg:col-span-4">
            <Tag variant={TRACK_TAG_VARIANT[section.track]}>{section.track.toUpperCase()}</Tag>
            <Tag variant="default">
              {section.formulaCount} {section.formulaCount === 1 ? 'FORMULA' : 'FORMULAS'}
            </Tag>
            <Tag variant="default">{section.totalEstMinutes} MIN TOTAL</Tag>
          </div>
        </div>

        {/* Formula Listing */}
        <section aria-label="Formulas in this section" className="p-4 sm:p-6 lg:p-8">
          {formulas.length > 0 ? (
            <ol className="space-y-5">
              {formulas.map((formula, idx) => (
                <li key={formula.id}>
                  <Link href={`/learn/${section.id}/${formula.id}`} className="focus-ring block">
                    <Card interactive>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="font-mono text-label font-bold uppercase text-ink">
                            FORMULA {String(idx + 1).padStart(2, '0')} · ORDER {formula.order}
                          </span>
                          <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                            {formula.title}
                          </h2>
                          {formula.prerequisites.length > 0 && (
                            <p className="font-mono text-label uppercase text-ink">
                              PREREQS: {formula.prerequisites.join(', ')}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Tag variant="read">DIFFICULTY {formula.difficulty}/3</Tag>
                          <Tag variant="default">{formula.estMinutes} MIN</Tag>
                        </div>
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="space-y-6 border-3 border-border bg-paper p-6">
              <p className="font-mono text-label font-bold uppercase text-ink">
                SECTION {section.paddedNumber} {'//'} NO FORMULAS AUTHORED YET
              </p>
              <p className="max-w-prose font-serif text-prose text-ink">
                Nothing has shipped in this section yet. Open Probability &amp; Entropy or Attention
                Mechanisms below to study live formulas now.
              </p>
              <Skeleton
                label="Upcoming section formulas pending authoring"
                className="h-16 w-full"
              />
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/learn/probability-and-entropy"
                  className="focus-ring border-3 border-border bg-yellow px-4 py-2 font-mono text-label font-bold uppercase text-on-yellow shadow-hard-sm"
                >
                  02 · PROBABILITY &amp; ENTROPY →
                </Link>
                <Link
                  href="/learn/attention-mechanisms"
                  className="focus-ring border-3 border-border bg-paper px-4 py-2 font-mono text-label font-bold uppercase text-ink shadow-hard-sm"
                >
                  06 · ATTENTION MECHANISMS →
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
