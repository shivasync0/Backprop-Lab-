import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { SupportLink, Tag } from '@/components/ui'
import { SUPPORT_MONTHLY_COSTS, getSupportUrl } from '@/lib/support'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Support Backprop Lab',
  description:
    'Optional support for Backprop Lab hosting, domain, and database costs via Buy Me a Coffee.',
  robots: { index: true, follow: true },
}

export default function SupportPage() {
  const supportUrl = getSupportUrl()
  const hasRealCosts =
    SUPPORT_MONTHLY_COSTS.hosting !== null &&
    SUPPORT_MONTHLY_COSTS.domain !== null &&
    SUPPORT_MONTHLY_COSTS.database !== null

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-2">
        <section aria-labelledby="support-title" className="border-b-2 border-border p-4 sm:p-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="mastered">100% OPTIONAL</Tag>
              <Tag variant="default">NO PAYWALLS · NO PERKS</Tag>
            </div>
            <h1 id="support-title" className="font-display text-h1 tracking-heading text-ink">
              SUPPORT BACKPROP LAB
            </h1>
            <p className="max-w-prose font-serif text-prose text-ink">
              Backprop Lab is free to study without ads or trackers. If you find the interactive
              math notebook helpful and want to chip in, optional tips help cover the basic
              infrastructure bills.
            </p>
          </div>
        </section>

        <section aria-labelledby="costs-heading" className="border-b-2 border-border">
          <SectionHeader
            number={1}
            id="costs-heading"
            title="WHAT SUPPORT PAYS FOR"
            kicker="HOSTING // DOMAIN // DATABASE"
          />

          <div className="space-y-4 p-4 sm:p-6 lg:p-8">
            <ul className="max-w-prose list-disc space-y-2 pl-5 font-serif text-prose text-ink">
              <li>
                <strong>Hosting:</strong> Vercel edge &amp; server runtime for fast page loads.
                {hasRealCosts && ` (${SUPPORT_MONTHLY_COSTS.hosting} ${SUPPORT_MONTHLY_COSTS.currency}/mo)`}
              </li>
              <li>
                <strong>Domain:</strong> Annual domain registration and DNS.
                {hasRealCosts && ` (${SUPPORT_MONTHLY_COSTS.domain} ${SUPPORT_MONTHLY_COSTS.currency}/mo)`}
              </li>
              <li>
                <strong>Database &amp; Auth:</strong> Supabase PostgreSQL storage and authentication.
                {hasRealCosts && ` (${SUPPORT_MONTHLY_COSTS.database} ${SUPPORT_MONTHLY_COSTS.currency}/mo)`}
              </li>
            </ul>

            {!hasRealCosts && (
              <p className="max-w-prose rounded-wobbly-sm border-2 border-border bg-paper p-3 font-mono text-xs text-pencil">
                {SUPPORT_MONTHLY_COSTS.todoNotice}
              </p>
            )}

            {supportUrl && <SupportLink variant="card" placement="support_page" />}
          </div>
        </section>

        <section aria-labelledby="payment-notes-heading" className="p-4 sm:p-6 lg:p-8">
          <SectionHeader
            number={2}
            id="payment-notes-heading"
            title="FAIRNESS & PAYMENT PRIVACY"
            kicker="OPTIONAL // HANDLED BY BUY ME A COFFEE & STRIPE"
            className="-mx-4 -mt-4 mb-6 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8"
          />

          <div className="space-y-4">
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Support is completely optional</strong> and never unlocks features, ranks,
              streaks, or badges—every formula, Pyodide sandbox, and mastery check stays open to
              all learners equally.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              All payments and tips are handled entirely by <strong>Buy Me a Coffee</strong> and{' '}
              <strong>Stripe</strong> on their own site. Backprop Lab never receives, sees, or
              stores your card or payment details.
            </p>
            <div className="flex flex-wrap gap-4 pt-2 font-hand text-label font-bold">
              <Link href="/privacy" className="focus-ring text-ink underline underline-offset-4">
                PRIVACY POLICY →
              </Link>
              <Link href="/terms" className="focus-ring text-ink underline underline-offset-4">
                TERMS OF SERVICE →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
