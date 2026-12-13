import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { Tag } from '@/components/ui'
import {
  GOOGLE_API_LIMITED_USE_NOTICE,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_LAST_UPDATED_DATE,
  getPublicContactEmail,
} from '@/lib/legal'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Plain-language Privacy Policy for Backprop Lab: Google & GitHub sign-in data, anonymous sessions, Supabase/Vercel processing, DPDP Act 2023 rights, and export/deletion.',
  robots: { index: true, follow: true },
}

export default function PrivacyPage() {
  const contactEmail = getPublicContactEmail()

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-2">
        {/* Hero Band */}
        <section aria-labelledby="privacy-title" className="border-b-2 border-border p-4 sm:p-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="mastered">NO THIRD-PARTY TRACKERS</Tag>
              <Tag variant="default">NO ADS · NO DATA SALE</Tag>
            </div>
            <h1
              id="privacy-title"
              className="font-display text-h1 tracking-heading text-ink"
            >
              PRIVACY POLICY
            </h1>
            <p className="font-mono text-label font-bold uppercase text-pencil">
              EFFECTIVE DATE: {LEGAL_EFFECTIVE_DATE} {'//'} LAST UPDATED: {LEGAL_LAST_UPDATED_DATE}
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab is an interactive machine-learning and reinforcement-learning math study
              notebook. This policy explains, in plain language, only what the application actually
              collects, stores, and processes—and how you can export or erase your records at any
              time.
            </p>
          </div>
        </section>

        {/* Section 01: Who We Are & Contact */}
        <section aria-labelledby="who-we-are-heading" className="border-b-2 border-border">
          <SectionHeader
            number={1}
            id="who-we-are-heading"
            title="WHO WE ARE & CONTACT"
            kicker="OPERATOR // PRIVACY & GRIEVANCE CONTACT"
          />
          <div className="space-y-3 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab is an independent educational web application operated by its project
              owner (<code>TODO-OWNER: Legal Entity / Operator Name</code>).
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              For privacy questions, data access/erasure requests, or grievances, contact:{' '}
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}`}
                  className="focus-ring font-mono font-bold text-blue underline underline-offset-4"
                >
                  {contactEmail}
                </a>
              ) : (
                <span className="font-mono font-bold text-ink">
                  TODO-OWNER: Set NEXT_PUBLIC_CONTACT_EMAIL in environment configuration
                </span>
              )}
              .
            </p>
          </div>
        </section>

        {/* Section 02: What We Collect & Why */}
        <section aria-labelledby="collect-heading" className="border-b-2 border-border">
          <SectionHeader
            number={2}
            id="collect-heading"
            title="WHAT WE COLLECT & WHAT IS STORED"
            kicker="AUTH PROVIDERS // LEARNING DATA // AGGREGATE COUNTERS"
          />

          <div className="grid grid-cols-1 divide-y-2 divide-border lg:grid-cols-2 lg:divide-x-2 lg:divide-y-0">
            <div className="space-y-3 p-4 sm:p-6">
              <h3 className="font-hand text-h3 font-bold uppercase tracking-heading text-ink">
                SIGN-IN DATA (GOOGLE, GITHUB & ANONYMOUS)
              </h3>
              <ul className="max-w-prose list-disc space-y-2 pl-5 font-serif text-prose text-ink">
                <li>
                  <strong>Google Sign-In:</strong> We receive your name, email address, and profile
                  picture, used only to create and show your account.
                </li>
                <li>
                  <strong>GitHub Sign-In:</strong> We receive your GitHub username, email address,
                  and avatar, used only to create and show your account.
                </li>
                <li>
                  <strong>Anonymous Guest Session:</strong> On your first visit (unless you sign
                  out), Supabase Auth creates an anonymous user ID and a <code>profiles</code> row
                  (display name, generated slug, default <code>Asia/Kolkata</code> timezone,{' '}
                  <code>is_public = false</code>, and <code>leaderboard_opt_in = false</code>) so
                  your progress works without a login wall.
                </li>
              </ul>
              <p
                data-testid="google-limited-use-notice"
                className="max-w-prose rounded-wobbly-sm border-2 border-border bg-yellow p-3 font-serif text-base text-on-yellow"
              >
                {GOOGLE_API_LIMITED_USE_NOTICE}
              </p>
            </div>

            <div className="space-y-3 p-4 sm:p-6">
              <h3 className="font-hand text-h3 font-bold uppercase tracking-heading text-ink">
                LEARNING DATA, ANALYTICS & COMMUNITY COUNTERS
              </h3>
              <ul className="max-w-prose list-disc space-y-2 pl-5 font-serif text-prose text-ink">
                <li>
                  <strong>Learning Tables:</strong> <code>progress</code> (status:{' '}
                  <code>unseen</code>, <code>read</code>, <code>practiced</code>,{' '}
                  <code>mastered</code>, best quiz score, SM-2 review dates),{' '}
                  <code>quiz_attempts</code> (submitted answers and server-graded pass/fail results
                  for the 10-attempt/day rate limit), <code>streaks</code> (current/longest streak
                  and freeze balance), <code>user_badges</code> (earned milestones),{' '}
                  <code>formula_votes</code> (optional topic votes), and <code>feedback</code>{' '}
                  (optional rating, category, message, page path, formula ID, viewport bucket, app
                  version, optional reply email, and <code>user_id</code> only if signed in,
                  readable only by site admins).
                </li>
                <li>
                  <strong>First-Party Events:</strong> <code>events</code> (<code>page_view</code>,{' '}
                  <code>read_complete</code>, <code>snippet_run</code>, <code>snippet_edit</code>,{' '}
                  <code>quiz_start</code>, <code>quiz_submit</code>) batched to{' '}
                  <code>/api/events</code> solely to compute your mastery state and daily streaks.
                </li>
                <li>
                  <strong>Aggregate Community Counters &amp; Learning Eye:</strong> The header
                  Learning Eye indicator displays only anonymous, cached aggregate counters
                  (active sessions, visitors today, learners today, and formulas mastered in the
                  last 24 hours) via <code>/api/community-live</code>. Its presence heartbeat
                  stores only your anonymous session ID and a last-seen timestamp, deletes rows
                  after 24 hours, supports one-click opt-out, and never collects IP addresses,
                  browser fingerprints, or third-party trackers.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 03: Cookies, LocalStorage & In-Browser Pyodide */}
        <section aria-labelledby="storage-heading" className="border-b-2 border-border">
          <SectionHeader
            number={3}
            id="storage-heading"
            title="COOKIES, LOCALSTORAGE & PYODIDE"
            kicker="SESSION & PREFERENCES ONLY // IN-BROWSER PYTHON"
          />
          <div className="space-y-3 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              We use essential Supabase Auth session cookies (<code>sb-*</code>) strictly to
              authenticate your session. We do not use advertising cookies or third-party analytics
              cookies. In your browser&apos;s <code>localStorage</code> and{' '}
              <code>sessionStorage</code>, we store only:
            </p>
            <ul className="max-w-prose list-disc space-y-1.5 pl-5 font-serif text-prose text-ink">
              <li>
                <code>backprop:theme</code> and <code>backprop:readable-mode</code> (Paper/Chalk
                theme and readable font toggle).
              </li>
              <li>
                <code>backprop_first_visit_notice_ack_v1</code> and{' '}
                <code>backprop_onboarding_done_v1</code> (UI dismissal flags).
              </li>
              <li>
                <code>backprop_event_queue_v1</code> and <code>backprop_active_user_id</code>{' '}
                (short-lived event batching queue, cleared on sign-out or account switch).
              </li>
              <li>
                <code>backprop_explicit_signout</code> in <code>sessionStorage</code> (prevents
                re-creating a guest session right after you sign out).
              </li>
            </ul>
            <p className="max-w-prose font-serif text-prose text-ink">
              All Python/NumPy code snippets run exclusively inside your browser&apos;s Pyodide Web
              Worker and are never sent to our servers for execution.
            </p>
          </div>
        </section>

        {/* Section 04: Processors, Transfers & No Sale */}
        <section aria-labelledby="processors-heading" className="border-b-2 border-border">
          <SectionHeader
            number={4}
            id="processors-heading"
            title="WHO PROCESSES DATA & TRANSFERS"
            kicker="ZERO THIRD-PARTY TRACKERS // NO SALE OF DATA"
          />
          <div className="space-y-3 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab uses <strong>zero third-party trackers</strong> and{' '}
              <strong>never sells or rents your personal data</strong> or uses it for advertising.
              Only the infrastructure and sign-in providers required to operate the service process
              data on our behalf or at your direction:
            </p>
            <ul className="max-w-prose list-disc space-y-1.5 pl-5 font-serif text-prose text-ink">
              <li>
                <strong>Supabase:</strong> Authentication, PostgreSQL database, and Row-Level
                Security (RLS) enforcement.
              </li>
              <li>
                <strong>Vercel:</strong> Application hosting, edge caching, and TLS termination.
              </li>
              <li>
                <strong>Google &amp; GitHub:</strong> OAuth identity providers when you choose to
                sign in or link your account with them.
              </li>
            </ul>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Optional Support &amp; Tips:</strong> Optional tips are processed by Buy Me a
              Coffee and Stripe, we never receive card details, and following the support link
              leaves our site.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>International Transfers:</strong> Because Supabase, Vercel, Google, and GitHub
              operate global cloud infrastructure, your data may be processed in jurisdictions
              outside your country of residence (including the United States and European Union)
              under their respective data-protection safeguards.
            </p>
          </div>
        </section>

        {/* Section 05: Retention, Security, Export & Deletion */}
        <section aria-labelledby="retention-heading" className="border-b-2 border-border">
          <SectionHeader
            number={5}
            id="retention-heading"
            title="RETENTION, SECURITY & YOUR CONTROLS"
            kicker="EXPORT JSON // CASCADING ERASURE"
          />
          <div className="space-y-4 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              Learning records are kept for as long as your account remains active so your heatmap,
              review schedule, and streaks stay intact. We protect accounts using PKCE OAuth flows,
              HTTPS/TLS, <code>no-store</code> headers on authenticated API routes, and PostgreSQL
              Row-Level Security isolating each user&apos;s rows.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              In{' '}
              <Link href="/settings" className="focus-ring font-bold underline underline-offset-4">
                Settings
              </Link>
              , you can click <strong>Export my data</strong> to download a complete JSON copy of
              your records, or use <strong>Delete my account</strong> to permanently erase your auth
              account and cascade-delete all associated database rows immediately.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/settings"
                className="transition-interact focus-ring inline-flex min-h-[44px] items-center rounded-wobbly-sm border-2 border-border bg-yellow px-4 py-2 font-hand text-label font-bold text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
              >
                EXPORT OR DELETE DATA IN SETTINGS →
              </Link>
              <Link
                href="/terms"
                className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
              >
                READ TERMS OF SERVICE →
              </Link>
            </div>
          </div>
        </section>

        {/* Section 06: Children, DPDP Act 2023 & Policy Changes */}
        <section aria-labelledby="dpdp-heading" className="p-4 sm:p-6 lg:p-8">
          <SectionHeader
            number={6}
            id="dpdp-heading"
            title="CHILDREN, DPDP ACT 2023 & CHANGES"
            kicker="AGE GUIDANCE // INDIA DPDP RIGHTS // UPDATES"
            className="-mx-4 -mt-4 mb-6 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8"
          />
          <div className="space-y-4">
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Children:</strong> Backprop Lab is not directed to children under 13. Users
              under 18 should use the service only with the involvement and supervision of a parent,
              guardian, or teacher.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Rights under the Indian Digital Personal Data Protection Act, 2023 (DPDP Act)
              — Subject to Legal Review:</strong> If you are located in India, you may request
              confirmation and access to your personal data, correction or updating of inaccurate
              profile details, erasure of your account and associated records (available
              self-service in{' '}
              <Link href="/settings" className="focus-ring font-bold underline underline-offset-4">
                Settings
              </Link>
              ), or contact our grievance contact listed in Section 01 regarding how your personal
              data is handled.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Changes to This Policy:</strong> If we make material changes to how data is
              handled, we will update this page and revise the Effective Date and Last Updated date
              above.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
