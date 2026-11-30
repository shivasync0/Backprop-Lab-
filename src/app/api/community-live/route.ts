import { NextResponse, type NextRequest } from 'next/server'
import { fetchCommunityLivePayload } from '@/lib/server/presence-service'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { createSupabaseServerClient } from '@/lib/server/supabaseServer'

export const dynamic = 'force-dynamic'

const CACHE_CONTROL_HEADER = 's-maxage=30, stale-while-revalidate=60'

export async function GET(request: NextRequest) {
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'

  const limit = checkRateLimit(`community-live:${clientIp}`, {
    maxRequests: 60,
    windowMs: 60_000,
  })

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'COMMUNITY LIVE RATE LIMIT HIT. WAIT A MINUTE AND RETRY.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(limit.retryAfterSeconds),
        },
      }
    )
  }

  const supabase = createSupabaseServerClient()
  const payload = await fetchCommunityLivePayload(supabase)

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Cache-Control': CACHE_CONTROL_HEADER,
    },
  })
}
