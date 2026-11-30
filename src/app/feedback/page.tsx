import type { Metadata } from 'next'
import Link from 'next/link'
import { FeedbackForm } from '@/components/feedback/FeedbackForm'
import { SectionHeader } from '@/components/layout'

export const metadata: Metadata = {
  title: 'Feedback',
  description:
    'Send bug reports, math corrections, or feature requests. Stored in an admin-only table protected by Supabase RLS.',
}

export default function FeedbackPage() {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-5xl border-x-0 border-border bg-paper xl:border-x-3">
        <section aria-labelledby="feedback-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="feedback-heading"
            title="FEEDBACK"
            kicker="DIRECT TO ADMIN // ZERO PUBLIC ACCESS"
          />

          <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            <p className="max-w-prose font-serif text-prose text-ink">
              Spot a wrong sign in a derivation, an ambiguous quiz distractor, or a runtime bug in
              the NumPy worker. Send it here. Messages are written to <code>public.feedback</code>{' '}
              with RLS blocking all client reads, so only site administrators can inspect them.
            </p>

            <FeedbackForm />

            <div className="flex flex-wrap gap-4 border-t-3 border-border pt-4 font-mono text-label font-bold uppercase">
              <Link
                href="/changelog"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                CHANGELOG →
              </Link>
              <Link
                href="/privacy"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                PRIVACY POLICY →
              </Link>
              <Link
                href="/terms"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                TERMS OF SERVICE →
              </Link>
              <Link
                href="/learn"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                ← BACK TO CURRICULUM
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
