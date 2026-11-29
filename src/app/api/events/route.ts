import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { processEventsBatch } from '@/lib/server/events-service'

/**
 * POST /api/events
 * Accepts JSON batches (up to 50 events) from fetch or navigator.sendBeacon.
 */
export async function POST(request: NextRequest) {
  let rawBody: unknown
  try {
    const text = await request.text()
    rawBody = JSON.parse(text)
  } catch {
    return NextResponse.json(
      { error: 'MALFORMED JSON BODY. SEND A VALID EVENTS ARRAY AND RETRY.' },
      { status: 400 }
    )
  }

  const result = await processEventsBatch(rawBody, {
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(result.body, { status: result.status })
}
