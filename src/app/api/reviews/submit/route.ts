import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { processReviewSubmission } from '@/lib/server/reviews-service'

/**
 * POST /api/reviews/submit
 * Grades a 1-question spaced-repetition review server-side and updates the formula's
 * review interval along [1, 3, 7, 21] days (or resets to 1 day & marks decayed on fail).
 */
export async function POST(request: NextRequest) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'MALFORMED JSON BODY. RELOAD /REVIEW AND SUBMIT AGAIN.' },
      { status: 400 }
    )
  }

  const result = await processReviewSubmission(rawBody, {
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(result.body, { status: result.status })
}
