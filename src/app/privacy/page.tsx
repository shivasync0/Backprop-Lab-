import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { Tag } from '@/components/ui'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Privacy & Data Controls',
  description:
    'Plain-language privacy policy explaining what Backprop Lab stores, retention rules, zero third-party trackers, and JSON export / account deletion.',
}

export default function PrivacyPage() {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* Hero Band */}
        <section aria-labelledby="privacy-title" className="border-b-3 border-border p-4 sm:p-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="mastered">NO THIRD-PARTY TRACKERS</Tag>
              <Tag variant="default">FIRST-PARTY SUPABASE DATA ONLY</Tag>
            </div>
            <h1
              id="privacy-title"
              className="font-heading text-h1 font-bold uppercase tracking-heading text-ink"
            >
              PRIVACY &amp; DATA POLICY
            </h1>
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab tracks only the minimum first-party learning records needed to save your
              formula progress, schedule spaced-repetition reviews, and maintain daily study
              streaks. Everything you own can be exported as JSON or permanently deleted at any
              time.
            </p>
          </div>
        </section>

        {/* Section 01: What Is Stored */}
        <section aria-labelledby="stored-data-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="stored-data-heading"
            title="WHAT IS STORED"
            kicker="FIRST-PARTY TABLES // WHY EACH RECORD EXISTS"
          />

          <div className="grid grid-cols-1 divide-y-3 divide-border lg:grid-cols-2 lg:divide-x-3 lg:divide-y-0">
            <div className="space-y-4 p-4 sm:p-6">
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                PROFILE &amp; IDENTITY (PROFILES)
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                On first visit we create an anonymous Supabase Auth session so your learning
                progress works immediately. If you upgrade via Google or GitHub, Supabase stores
                your email and links your existing progress. Your <code>profiles</code> row stores
                your display name, URL slug, timezone (for daily streak dates),{' '}
                <code>is_public</code> (off by default), and <code>leaderboard_opt_in</code> (off by
                default).
              </p>
            </div>

            <div className="space-y-4 p-4 sm:p-6">
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                PROGRESS, QUIZZES &amp; STREAKS
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                The <code>progress</code> table stores per-formula learning state (
                <code>unseen</code>, <code>read</code>, <code>practiced</code>,{' '}
                <code>mastered</code>), best quiz score, and spaced-repetition dates.{' '}
                <code>quiz_attempts</code> stores your submitted answers and server-graded pass/fail
                results to enforce the 10-attempt/day rate limit. <code>streaks</code> and{' '}
                <code>user_badges</code> store your local study streak, freeze balance, and earned
                milestones.
              </p>
            </div>
          </div>

          <div className="border-t-3 border-border p-4 sm:p-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              ACTIVITY EVENTS &amp; LOCAL BROWSER STORAGE
            </h3>
            <p className="mt-2 max-w-prose font-serif text-prose text-ink">
              First-party events (<code>page_view</code>, <code>read_complete</code>,{' '}
              <code>snippet_run</code>, <code>snippet_edit</code>, <code>quiz_start</code>,{' '}
              <code>quiz_submit</code>) are queued briefly in browser <code>localStorage</code> and
              batched directly to our <code>/api/events</code> endpoint. All NumPy snippets execute
              exclusively inside your browser&apos;s Pyodide Web Worker and are never sent to our
              servers for execution.
            </p>
            <p className="mt-3 max-w-prose font-serif text-prose text-ink">
              <strong>Session Isolation &amp; DPDP / Data-Protection Safeguards:</strong> Every
              signed-in user (Guest, Google, or GitHub) receives a designated PKCE-verified session
              isolated by PostgreSQL Row-Level Security (RLS), <code>no-store</code> auth/API cache
              headers, and automatic clearing of user-scoped browser queues on sign-out or account
              switch. Data is processed strictly for your requested learning progress and can be
              exported or permanently erased at any time.
            </p>
            <p className="mt-3 max-w-prose font-serif text-prose text-ink">
              The header Learning Eye indicator displays only anonymous, cached aggregate counters
              (active sessions, visitors today, learners today, and formulas mastered in the last
              24 hours). Its presence heartbeat stores only your anonymous session ID and a
              last-seen timestamp, deletes rows after 24 hours, supports one-click opt-out, and
              never collects IP addresses, browser fingerprints, or third-party trackers.
            </p>
          </div>
        </section>

        {/* Section 02: Retention & Deletion */}
        <section aria-labelledby="retention-heading" className="border-b-3 border-border">
          <SectionHeader
            number={2}
            id="retention-heading"
            title="RETENTION &amp; YOUR CONTROLS"
            kicker="EXPORT JSON // CASCADING ACCOUNT DELETION"
          />

          <div className="space-y-4 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              Your learning records are retained for as long as your account remains active so that
              your 52-week activity heatmap, spaced-repetition intervals, and study streaks remain
              intact across visits. Anonymous guest accounts follow the same retention and can be
              exported or deleted at any time.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              In{' '}
              <Link href="/settings" className="focus-ring font-bold underline underline-offset-4">
                Settings
              </Link>
              , you can click <strong>Export my data</strong> to download a full JSON snapshot of
              your <code>profile</code>, <code>progress</code>, <code>events</code>, and{' '}
              <code>quiz_attempts</code>, or use <strong>Delete my account</strong> (with typed
              confirmation) to permanently erase your auth user and cascade-delete every associated
              database row immediately.
            </p>
          </div>
        </section>

        {/* Section 03: Zero Third-Party Trackers */}
        <section aria-labelledby="no-trackers-heading" className="p-4 sm:p-6 lg:p-8">
          <SectionHeader
            number={3}
            id="no-trackers-heading"
            title="NO THIRD-PARTY TRACKERS"
            kicker="ZERO EXTERNAL SCRIPTS // ZERO AD PIXELS"
            className="-mx-4 -mt-4 mb-6 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8"
          />

          <div className="space-y-4">
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab uses <strong>zero third-party trackers</strong>: no Google Analytics,
              Mixpanel, Segment, Hotjar, Meta/Facebook Pixel, cross-site advertising cookies, or
              external runtime font CDN beacons. The only cookies set are essential Supabase Auth
              session cookies needed to authenticate your requests.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/settings"
                className="transition-interact focus-ring inline-flex min-h-[44px] items-center rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
              >
                MANAGE EXPORT &amp; DELETION IN SETTINGS →
              </Link>
              <Link
                href="/dashboard"
                className="focus-ring inline-flex min-h-[44px] items-center rounded-none border-3 border-border bg-paper px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-ink"
              >
                BACK TO DASHBOARD
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
