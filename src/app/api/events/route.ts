import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { processEventsBatch } from '@/lib/server/events-service'
import { checkRateLimit } from '@/lib/server/rate-limit'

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

  const user = await getUser()
  if (user) {
    const limit = checkRateLimit(`events:${user.id}`, { maxRequests: 60, windowMs: 60_000 })
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'EVENT RATE LIMIT HIT. WAIT A MOMENT BEFORE SENDING MORE EVENTS.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }
  }

  const result = await processEventsBatch(rawBody, {
    getAuthenticatedUser: async () => (user ? { id: user.id } : null),
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(result.body, { status: result.status })
}
