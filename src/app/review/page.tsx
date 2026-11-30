import type { Metadata } from 'next'
import { SectionHeader } from '@/components/layout'
import { ReviewFeedbackSection, ReviewQueue } from '@/components/review'
import { getUser } from '@/lib/server/auth'
import { getDueReviewsForUser, type DueReviewItem } from '@/lib/server/reviews-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Due for Review',
  description:
    'Spaced-repetition 1-question formula reviews scheduled at 1, 3, 7, and 21 day intervals.',
}

async function loadInitialDueReviews(): Promise<DueReviewItem[]> {
  try {
    const user = await getUser()
    if (!user) return []

    const res = await getDueReviewsForUser({
      getAuthenticatedUser: async () => ({ id: user.id }),
      getAdminClient: () => createSupabaseAdminClient(),
    })

    if (res.status === 200 && Array.isArray(res.body.due)) {
      return res.body.due as DueReviewItem[]
    }
    return []
  } catch {
    return []
  }
}

export default async function ReviewPage() {
  const initialDue = await loadInitialDueReviews()

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        <section aria-labelledby="section-review-queue" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="section-review-queue"
            title="DUE FOR REVIEW"
            kicker="SPACED REPETITION // 1 · 3 · 7 · 21 DAYS"
          />

          <div className="p-4 sm:p-6 lg:p-8">
            <ReviewQueue initialDue={initialDue} />
          </div>
        </section>

        <section aria-labelledby="section-review-feedback">
          <SectionHeader
            number={2}
            id="section-review-feedback"
            title="FEEDBACK"
            kicker="OPTIONAL // ADMIN-ONLY INBOX"
          />

          <div className="p-4 sm:p-6 lg:p-8">
            <ReviewFeedbackSection />
          </div>
        </section>
      </div>
    </main>
  )
}
