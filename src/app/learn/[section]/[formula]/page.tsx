import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  FormulaReaderShell,
  FormulaSlab,
  LiveFormulaStateStamp,
  flatProseMdxComponents,
  whiteSlabMdxComponents,
  type TocBlockItem,
} from '@/components/learn'
import { Button, Card, Tag } from '@/components/ui'
import {
  compileMathMdx,
  getAllFormulaParams,
  getFormulaDocument,
  toPlainSummary,
} from '@/lib/formula-content'
import { FORMULAS_BY_ID } from '@/lib/generated'

export const dynamicParams = false

interface FormulaPageProps {
  params: {
    section: string
    formula: string
  }
}

const TOC_BLOCKS: readonly TocBlockItem[] = [
  { id: 'block-01', number: '01', label: 'Title' },
  { id: 'block-02', number: '02', label: 'Equation' },
  { id: 'block-03', number: '03', label: 'What it means' },
  { id: 'block-04', number: '04', label: 'Where used' },
  { id: 'block-05', number: '05', label: 'Worked example' },
  { id: 'block-06', number: '06', label: 'Run it' },
  { id: 'block-07', number: '07', label: 'Sources' },
  { id: 'block-08', number: '08', label: 'Check yourself' },
  { id: 'block-09', number: '09', label: 'Next up' },
]

export function generateStaticParams() {
  return getAllFormulaParams()
}

export function generateMetadata({ params }: FormulaPageProps): Metadata {
  const doc = getFormulaDocument(params.section, params.formula)
  if (!doc) return {}

  const { meta, section, sections } = doc
  const summary = toPlainSummary(sections.whatItMeans || sections.whereModelUsesIt)
  const description = `${summary} Difficulty ${meta.difficulty}/3 · ${meta.estMinutes} min.`
  const canonicalUrl = `/learn/${section.id}/${meta.id}`

  return {
    title: `${meta.title} — ${section.title}`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      title: `${meta.title} | Backprop Lab`,
      description,
      url: canonicalUrl,
      siteName: 'Backprop Lab',
      section: section.title,
    },
    twitter: {
      card: 'summary',
      title: `${meta.title} | Backprop Lab`,
      description,
    },
  }
}

export default async function FormulaPage({ params }: FormulaPageProps) {
  const doc = getFormulaDocument(params.section, params.formula)
  if (!doc) {
    notFound()
  }

  const { meta, section, sections, prevInSection, nextInSection, nextUp, dependentFormulas } = doc

  const [EquationMdx, WhatItMeansMdx, WhereUsesMdx, WorkedExampleMdx] = await Promise.all([
    compileMathMdx(sections.equation),
    compileMathMdx(sections.whatItMeans),
    compileMathMdx(sections.whereModelUsesIt),
    compileMathMdx(sections.workedExample),
  ])

  const mcqCount = meta.quiz.filter((q) => q.type === 'mcq').length
  const numericCount = meta.quiz.filter((q) => q.type === 'numeric').length

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <FormulaReaderShell tocItems={TOC_BLOCKS} formulaId={meta.id} sectionId={section.id}>
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 border-b-3 border-border pb-3 font-mono text-label uppercase text-ink"
        >
          <Link href="/learn" className="focus-ring font-bold underline-offset-4 hover:underline">
            LEARN
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/learn/${section.id}`}
            className="focus-ring font-bold underline-offset-4 hover:underline"
          >
            {section.paddedNumber} {section.title}
          </Link>
          <span aria-hidden="true">/</span>
          <span>{meta.id}</span>
        </nav>

        {/* ── 01. TITLE WITH DIFFICULTY & EST MINUTES + STATE STAMP ─────────── */}
        <FormulaSlab id="block-01" number="01" tabLabel="TITLE">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-4">
              <h1 className="font-heading text-h1 font-bold uppercase tracking-heading text-ink">
                {meta.title}
              </h1>

              <div className="flex flex-wrap gap-2">
                <Tag variant="read">DIFFICULTY {meta.difficulty}/3</Tag>
                <Tag variant="default">{meta.estMinutes} MIN</Tag>
                <Tag variant="default">
                  {section.paddedNumber} · {section.title}
                </Tag>
              </div>

              {meta.prerequisites.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="font-mono text-label font-bold uppercase text-ink">
                    PREREQUISITES:
                  </span>
                  {meta.prerequisites.map((prereqId) => {
                    const prereq = FORMULAS_BY_ID[prereqId]
                    if (!prereq) return null
                    return (
                      <Link
                        key={prereq.id}
                        href={`/learn/${prereq.section}/${prereq.id}`}
                        className="focus-ring border-2 border-border bg-paper px-2 py-0.5 font-mono text-label font-bold uppercase text-ink underline-offset-4 hover:underline"
                      >
                        {prereq.title}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>

            <LiveFormulaStateStamp formulaId={meta.id} initialState="UNSEEN" />
          </div>
        </FormulaSlab>

        {/* ── 02. EQUATION (WHITE SLAB, CORNER LABEL, HORIZONTALLY SCROLLABLE) */}
        <FormulaSlab
          id="block-02"
          number="02"
          tabLabel="EQUATION"
          bodyClassName="relative bg-[#FFFFFF] text-[#000000] p-0"
        >
          <span className="absolute right-0 top-0 z-10 border-b-3 border-l-3 border-[#000000] bg-yellow px-2.5 py-1 font-mono text-label font-bold uppercase text-on-yellow">
            EQUATION
          </span>
          <div
            tabIndex={0}
            aria-label="Scrollable equation container"
            className="focus-ring max-w-full overflow-x-auto px-4 pb-6 pt-12 sm:px-6"
          >
            <EquationMdx components={whiteSlabMdxComponents} />
          </div>
        </FormulaSlab>

        {/* ── 03. WHAT IT MEANS ─────────────────────────────────────────────── */}
        <FormulaSlab id="block-03" number="03" tabLabel="WHAT IT MEANS">
          <WhatItMeansMdx components={flatProseMdxComponents} />
        </FormulaSlab>

        {/* ── 04. WHERE A MODEL USES IT ─────────────────────────────────────── */}
        <FormulaSlab id="block-04" number="04" tabLabel="WHERE A MODEL USES IT">
          <WhereUsesMdx components={flatProseMdxComponents} />
        </FormulaSlab>

        {/* ── 05. WORKED EXAMPLE ────────────────────────────────────────────── */}
        <FormulaSlab id="block-05" number="05" tabLabel="WORKED EXAMPLE">
          <WorkedExampleMdx components={flatProseMdxComponents} />
        </FormulaSlab>

        {/* ── 06. RUN IT (PLACEHOLDER) ──────────────────────────────────────── */}
        <FormulaSlab id="block-06" number="06" tabLabel="RUN IT">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="max-w-prose font-serif text-prose text-ink">
                In-browser Pyodide NumPy execution arrives in an upcoming release. Preview the
                executable reference snippet below:
              </p>
              <Button variant="primary" size="sm" disabled>
                RUN IN BROWSER (SOON)
              </Button>
            </div>

            {sections.numpySnippet && (
              <pre className="max-w-full overflow-x-auto rounded-none border-3 border-border bg-band p-4 font-mono text-sm text-on-band">
                <code>{sections.numpySnippet}</code>
              </pre>
            )}
          </div>
        </FormulaSlab>

        {/* ── 07. SOURCES ───────────────────────────────────────────────────── */}
        <FormulaSlab id="block-07" number="07" tabLabel="SOURCES">
          <ul className="divide-y-3 divide-border border-3 border-border">
            {meta.sources.map((source) => (
              <li key={source.url} className="p-3 sm:p-4">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring flex flex-wrap items-center justify-between gap-2 font-serif text-prose font-semibold text-ink underline-offset-4 hover:underline"
                >
                  <span>{source.title}</span>
                  <span className="font-mono text-label uppercase">OPEN PAPER ↗</span>
                </a>
              </li>
            ))}
          </ul>
        </FormulaSlab>

        {/* ── 08. CHECK YOURSELF (PLACEHOLDER) ──────────────────────────────── */}
        <FormulaSlab id="block-08" number="08" tabLabel="CHECK YOURSELF">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Tag variant="practiced">{meta.quiz.length} QUESTIONS</Tag>
                <Tag variant="default">{mcqCount} MCQ</Tag>
                <Tag variant="default">{numericCount} NUMERIC</Tag>
              </div>
              <Button variant="secondary" size="sm" disabled>
                SUBMIT QUIZ (SOON)
              </Button>
            </div>

            <p className="max-w-prose font-serif text-prose text-ink">
              Interactive mastery check coming soon. Answers are graded strictly server-side to
              update your READ → PRACTICED → MASTERED state and SM-2 review interval.
            </p>

            <ol className="divide-y-3 divide-border border-3 border-border">
              {meta.quiz.map((question, idx) => (
                <li key={idx} className="space-y-1 p-3 sm:p-4">
                  <span className="font-mono text-label font-bold uppercase text-ink">
                    Q{idx + 1} · {question.type.toUpperCase()}
                  </span>
                  <p className="max-w-prose font-serif text-prose text-ink">{question.prompt}</p>
                </li>
              ))}
            </ol>
          </div>
        </FormulaSlab>

        {/* ── 09. NEXT UP (PREREQUISITE-LINKED FORMULA) ─────────────────────── */}
        <FormulaSlab id="block-09" number="09" tabLabel="NEXT UP">
          {nextUp ? (
            <div className="space-y-4">
              <p className="font-mono text-label font-bold uppercase text-ink">
                UNLOCKED BY THIS FORMULA (PREREQUISITE MATCH)
              </p>

              <Link href={`/learn/${nextUp.section}/${nextUp.id}`} className="focus-ring block">
                <Card interactive>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                      <span className="font-mono text-label font-bold uppercase text-ink">
                        {String(nextUp.sectionNumber).padStart(2, '0')} · {nextUp.sectionTitle}
                      </span>
                      <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                        {nextUp.title} →
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Tag variant="read">DIFFICULTY {nextUp.difficulty}/3</Tag>
                      <Tag variant="default">{nextUp.estMinutes} MIN</Tag>
                    </div>
                  </div>
                </Card>
              </Link>

              {dependentFormulas.length > 1 && (
                <p className="font-mono text-label uppercase text-ink">
                  +{dependentFormulas.length - 1} MORE FORMULA(S) BUILD ON {meta.title}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="font-mono text-label font-bold uppercase text-ink">
                END OF DEPENDENCY BRANCH
              </p>
              <p className="max-w-prose font-serif text-prose text-ink">
                No downstream formulas list {meta.title} as a prerequisite yet. Continue browsing
                all 20 curriculum sections.
              </p>
              <Link
                href="/learn"
                className="focus-ring transition-interact inline-flex items-center justify-center rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
              >
                BROWSE ALL 20 SECTIONS →
              </Link>
            </div>
          )}
        </FormulaSlab>

        {/* ── PREVIOUS & NEXT WITHIN THE SECTION ────────────────────────────── */}
        <nav
          aria-label="Previous and next formulas in section"
          className="grid grid-cols-12 border-3 border-border bg-paper"
        >
          <div className="col-span-12 border-b-3 border-border p-4 sm:col-span-6 sm:border-b-0 sm:border-r-3">
            {prevInSection ? (
              <Link
                href={`/learn/${section.id}/${prevInSection.id}`}
                data-testid="prev-in-section"
                className="focus-ring block space-y-1"
              >
                <span className="block font-mono text-label font-bold uppercase text-ink">
                  ← PREVIOUS IN SECTION
                </span>
                <span className="block font-heading text-lg font-bold uppercase tracking-heading text-ink underline-offset-4 hover:underline">
                  {prevInSection.title}
                </span>
              </Link>
            ) : (
              <Link
                href={`/learn/${section.id}`}
                data-testid="prev-in-section"
                className="focus-ring block space-y-1"
              >
                <span className="block font-mono text-label uppercase text-ink">
                  START OF SECTION
                </span>
                <span className="block font-heading text-lg font-bold uppercase tracking-heading text-ink underline-offset-4 hover:underline">
                  ← BACK TO {section.title}
                </span>
              </Link>
            )}
          </div>

          <div className="col-span-12 p-4 sm:col-span-6 sm:text-right">
            {nextInSection ? (
              <Link
                href={`/learn/${section.id}/${nextInSection.id}`}
                data-testid="next-in-section"
                className="focus-ring block space-y-1"
              >
                <span className="block font-mono text-label font-bold uppercase text-ink">
                  NEXT IN SECTION →
                </span>
                <span className="block font-heading text-lg font-bold uppercase tracking-heading text-ink underline-offset-4 hover:underline">
                  {nextInSection.title}
                </span>
              </Link>
            ) : (
              <Link
                href="/learn"
                data-testid="next-in-section"
                className="focus-ring block space-y-1"
              >
                <span className="block font-mono text-label uppercase text-ink">
                  END OF SECTION
                </span>
                <span className="block font-heading text-lg font-bold uppercase tracking-heading text-ink underline-offset-4 hover:underline">
                  ALL 20 SECTIONS →
                </span>
              </Link>
            )}
          </div>
        </nav>
      </FormulaReaderShell>
    </main>
  )
}
