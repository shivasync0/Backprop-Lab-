import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { Tag } from '@/components/ui'
import {
  JURISDICTION_CITY_PLACEHOLDER,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_LAST_UPDATED_DATE,
  getPublicContactEmail,
} from '@/lib/legal'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms of Service for Backprop Lab: educational use, accounts, acceptable use, intellectual property, disclaimers, and governing law.',
  robots: { index: true, follow: true },
}

export default function TermsPage() {
  const contactEmail = getPublicContactEmail()

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-2">
        {/* Hero Band */}
        <section aria-labelledby="terms-title" className="border-b-2 border-border p-4 sm:p-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="default">EDUCATIONAL REFERENCE</Tag>
              <Tag variant="read">AS-IS LEARNING TOOL</Tag>
            </div>
            <h1 id="terms-title" className="font-display text-h1 tracking-heading text-ink">
              TERMS OF SERVICE
            </h1>
            <p className="font-mono text-label font-bold uppercase text-pencil">
              EFFECTIVE DATE: {LEGAL_EFFECTIVE_DATE} {'//'} LAST UPDATED: {LEGAL_LAST_UPDATED_DATE}
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              By accessing or using Backprop Lab, you agree to these Terms of Service and acknowledge
              our{' '}
              <Link href="/privacy" className="focus-ring font-bold underline underline-offset-4">
                Privacy Policy
              </Link>
              . If you do not agree, please do not use the service.
            </p>
          </div>
        </section>

        {/* Section 01: Service Description & Accounts */}
        <section aria-labelledby="service-heading" className="border-b-2 border-border">
          <SectionHeader
            number={1}
            id="service-heading"
            title="SERVICE DESCRIPTION & ACCOUNTS"
            kicker="LEARNING REFERENCE // ONE PERSON PER ACCOUNT"
          />
          <div className="grid grid-cols-1 divide-y-2 divide-border lg:grid-cols-2 lg:divide-x-2 lg:divide-y-0">
            <div className="space-y-3 p-4 sm:p-6">
              <h3 className="font-hand text-h3 font-bold uppercase tracking-heading text-ink">
                EDUCATIONAL PURPOSE ONLY
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                Backprop Lab is an educational reference and practice tool for machine-learning and
                reinforcement-learning mathematics. While we strive for mathematical clarity, we
                make no guarantee of completeness or accuracy. All formulas, derivations, and code
                snippets are provided &ldquo;as is&rdquo; for learning and must be independently
                verified before use in production systems, safety-critical engineering, or financial
                decisions.
              </p>
            </div>

            <div className="space-y-3 p-4 sm:p-6">
              <h3 className="font-hand text-h3 font-bold uppercase tracking-heading text-ink">
                ACCOUNTS & RESPONSIBILITY
              </h3>
              <p className="max-w-prose font-serif text-prose text-ink">
                You may study using an anonymous guest session or sign in with Google or GitHub.
                Accounts are for individual learners—one person per account—and you are responsible
                for activity under your session and for keeping your linked OAuth credentials
                secure.
              </p>
            </div>
          </div>
        </section>

        {/* Section 02: Acceptable Use */}
        <section aria-labelledby="acceptable-use-heading" className="border-b-2 border-border">
          <SectionHeader
            number={2}
            id="acceptable-use-heading"
            title="ACCEPTABLE USE"
            kicker="FAIR ACCESS // NO ABUSE OR AUTOMATED ATTACKS"
          />
          <div className="space-y-3 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              You agree not to:
            </p>
            <ul className="max-w-prose list-disc space-y-1.5 pl-5 font-serif text-prose text-ink">
              <li>
                Scrape, crawl, or bulk-harvest pages or APIs in a way that degrades or harms the
                service.
              </li>
              <li>
                Abuse, automate, or attempt to bypass quiz grading, rate limits, or event-tracking
                endpoints.
              </li>
              <li>
                Probe, attack, disrupt, or attempt unauthorized access to any user account,
                database, or infrastructure.
              </li>
            </ul>
          </div>
        </section>

        {/* Section 03: Intellectual Property & User Content */}
        <section aria-labelledby="ip-heading" className="border-b-2 border-border">
          <SectionHeader
            number={3}
            id="ip-heading"
            title="INTELLECTUAL PROPERTY & USER CONTENT"
            kicker="PERSONAL LEARNING LICENSE // FEEDBACK & PROFILES"
          />
          <div className="space-y-3 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Site Content:</strong> All original curriculum text, worked examples,
              illustrations, and interface code belong to the Backprop Lab owner and are licensed to
              you solely for personal, non-commercial learning use.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>User Content &amp; Feedback:</strong> You retain ownership of any display
              name or profile details you choose to publish. If you submit feedback, bug reports, or
              corrections through <code>/feedback</code>, you grant us permission to use those
              suggestions to improve the service without compensation or obligation.
            </p>
          </div>
        </section>

        {/* Section 04: Termination, Disclaimers & Governing Law */}
        <section aria-labelledby="liability-heading" className="p-4 sm:p-6 lg:p-8">
          <SectionHeader
            number={4}
            id="liability-heading"
            title="TERMINATION, LIABILITY & GOVERNING LAW"
            kicker="INDIA GOVERNING LAW // CONTACT"
            className="-mx-4 -mt-4 mb-6 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8"
          />
          <div className="space-y-4">
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Termination:</strong> We may suspend or terminate accounts that violate these
              Terms or abuse the service. You may stop using Backprop Lab or permanently delete your
              account at any time in{' '}
              <Link href="/settings" className="focus-ring font-bold underline underline-offset-4">
                Settings
              </Link>
              .
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Disclaimers &amp; Limitation of Liability:</strong> To the maximum extent
              permitted by applicable law, Backprop Lab is provided &ldquo;as is&rdquo; and
              &ldquo;as available&rdquo; without warranties of any kind. Neither Backprop Lab nor
              its owner will be liable for any indirect, incidental, special, consequential, or
              production damages arising from your use of the site or its mathematical content.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Optional Support:</strong> Support is voluntary, non-refundable by us
              (refunds are handled by the payment provider), and gives no extra rights, features, or
              badges.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Changes to Terms:</strong> We may update these Terms from time to time and
              will update the Effective Date and Last Updated date at the top of this page.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Governing Law:</strong> These Terms are governed by the laws of India, subject
              to the exclusive jurisdiction of the courts at{' '}
              <code>{JURISDICTION_CITY_PLACEHOLDER}</code>.
            </p>
            <p className="max-w-prose font-serif text-prose text-ink">
              <strong>Contact:</strong>{' '}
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
      </div>
    </main>
  )
}
