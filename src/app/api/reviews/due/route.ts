import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { getDueReviewsForUser } from '@/lib/server/reviews-service'

export const dynamic = 'force-dynamic'

/**
 * GET /api/reviews/due
 * Returns formulas whose `next_review_at` is in the past, ordered by most overdue first,
 * with a single drawn (sanitized) review question per formula.
 */
export async function GET() {
  const result = await getDueReviewsForUser({
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(result.body, { status: result.status })
}
