import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { Tag } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Release history for Backprop Lab curriculum, runtime, and platform updates.',
}

interface ReleaseEntry {
  version: string
  date: string
  status: 'mastered' | 'practiced' | 'read'
  label: string
  title: string
  notes: string[]
}

const RELEASES: ReleaseEntry[] = [
  {
    version: 'v0.4.0',
    date: '2026-11-29',
    status: 'mastered',
    label: 'RELEASE // DEPLOY READY',
    title: 'ACCESSIBILITY, BUNDLE BUDGET & FEEDBACK',
    notes: [
      'Cut /learn/[section]/[formula] client JS to 110 KB gzipped via lazy-loaded KaTeX CSS, CodeMirror, and Supabase auth.',
      'Enforced 44px minimum mobile tap targets, WCAG AA contrast across light and dark tokens, and prefers-reduced-motion support.',
      'Added /changelog and /feedback backed by an admin-only RLS table (public.feedback).',
    ],
  },
  {
    version: 'v0.3.0',
    date: '2026-11-22',
    status: 'practiced',
    label: 'RELEASE // GAMIFICATION & ADMIN',
    title: 'STREAKS, BADGES, SM-2 REVIEWS & /ADMIN',
    notes: [
      'Added timezone-aware streak updates with 7-day freeze refills and idempotent sticker badge awards.',
      'Shipped SM-2 spaced-repetition review queue (/review) and /admin analytics dashboard with Recharts and CSV export.',
      'Added /privacy, JSON data export, typed account deletion, and opt-in public profiles (/u/[slug]).',
    ],
  },
  {
    version: 'v0.2.0',
    date: '2026-11-15',
    status: 'read',
    label: 'RELEASE // EXECUTION & GRADING',
    title: 'PYODIDE WORKER & SERVER-GRADED QUIZZES',
    notes: [
      'Executed NumPy snippets inside an isolated Web Worker with a 10-second timeout and zero cookie access.',
      'Moved quiz answers and numeric tolerance grading strictly server-side behind /api/quiz/submit.',
    ],
  },
  {
    version: 'v0.1.0',
    date: '2026-11-08',
    status: 'read',
    label: 'RELEASE // FOUNDATION',
    title: '20-SECTION CURRICULUM & NEO-BRUTALIST SHELL',
    notes: [
      'Established the 20-section LLM and RL formula curriculum with MDX + KaTeX rendering and content schema validation.',
      'Defined the neo-brutalist design system in STYLE.md with Space Grotesk, JetBrains Mono, and Source Serif 4.',
    ],
  },
]

export default function ChangelogPage() {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-5xl border-x-0 border-border bg-paper xl:border-x-3">
        <section aria-labelledby="changelog-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="changelog-heading"
            title="CHANGELOG"
            kicker="SHIPPED BUILDS // VERIFIED RELEASES"
          />

          <div className="divide-y-3 divide-border">
            {RELEASES.map((release) => (
              <article key={release.version} className="space-y-4 p-4 sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <Tag variant={release.status}>{release.version}</Tag>
                    <span className="font-mono text-label font-bold uppercase text-ink">
                      {release.label}
                    </span>
                  </div>
                  <time
                    dateTime={release.date}
                    className="font-mono text-label font-bold uppercase text-ink"
                  >
                    {release.date}
                  </time>
                </div>

                <h2 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                  {release.title}
                </h2>

                <ul className="list-disc space-y-2 pl-5 font-serif text-prose text-ink">
                  {release.notes.map((note) => (
                    <li key={note} className="max-w-prose">
                      {note}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 border-t-3 border-border p-4 font-mono text-label font-bold uppercase sm:p-6 lg:p-8">
            <Link
              href="/feedback"
              className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
            >
              SEND FEEDBACK →
            </Link>
            <Link
              href="/learn"
              className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
            >
              OPEN CURRICULUM →
            </Link>
            <Link
              href="/"
              className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
            >
              ← BACK HOME
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
