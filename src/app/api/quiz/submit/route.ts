import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { processQuizSubmission } from '@/lib/server/quiz-service'

/**
 * POST /api/quiz/submit
 * Loads correct quiz answers strictly server-side from the content index,
 * enforces 10 attempts/formula/day, grades answers, persists quiz_attempts,
 * and updates progress (mastered with next_review_at = now + 1 day when score >= 2).
 */
export async function POST(request: NextRequest) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'MALFORMED JSON BODY. RELOAD AND SUBMIT ALL 3 ANSWERS AGAIN.' },
      { status: 400 }
    )
  }

  const result = await processQuizSubmission(rawBody, {
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(result.body, { status: result.status })
}
