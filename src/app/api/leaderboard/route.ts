import { NextResponse, type NextRequest } from 'next/server'
import { getOptInLeaderboard } from '@/lib/server/profile-service'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  const limit = checkRateLimit(`leaderboard:${clientIp}`, {
    maxRequests: 60,
    windowMs: 60_000,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'LEADERBOARD RATE LIMIT HIT. WAIT A MINUTE AND REOPEN.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(limit.retryAfterSeconds),
        },
      }
    )
  }

  try {
    const entries = await getOptInLeaderboard({
      getAdminClient: () => createSupabaseAdminClient(),
      limit: 50,
    })

    return NextResponse.json({ entries }, { status: 200, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json(
      { entries: [] },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
