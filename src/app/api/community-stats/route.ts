import { NextResponse, type NextRequest } from 'next/server'
import type { CommunityStatsResponse } from '@/lib/community-pulse'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { createSupabaseServerClient } from '@/lib/server/supabaseServer'

export const dynamic = 'force-dynamic'

const CACHE_CONTROL_HEADER = 's-maxage=300, stale-while-revalidate=600'

function jsonWithCache(body: CommunityStatsResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': CACHE_CONTROL_HEADER,
    },
  })
}

export async function GET(request: NextRequest) {
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'

  const limit = checkRateLimit(`community-stats:${clientIp}`, {
    maxRequests: 60,
    windowMs: 60_000,
  })

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'COMMUNITY STATS RATE LIMIT HIT. WAIT A MINUTE AND RETRY.' },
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
    const supabase = createSupabaseServerClient()
    if (!supabase) {
      return jsonWithCache({ available: false }, 200)
    }

    const { data, error } = await supabase.rpc('community_stats')
    if (error || !data) {
      return jsonWithCache({ available: false }, 200)
    }

    const row = Array.isArray(data) ? data[0] : data
    if (!row || typeof row !== 'object') {
      return jsonWithCache({ available: false }, 200)
    }

    const learners_total = Math.max(0, Math.trunc(Number(row.learners_total ?? 0)))
    const learners_7d = Math.max(0, Math.trunc(Number(row.learners_7d ?? 0)))
    const formulas_mastered_total = Math.max(
      0,
      Math.trunc(Number(row.formulas_mastered_total ?? 0))
    )
    const sessions_today = Math.max(0, Math.trunc(Number(row.sessions_today ?? 0)))

    if (
      !Number.isFinite(learners_total) ||
      !Number.isFinite(learners_7d) ||
      !Number.isFinite(formulas_mastered_total) ||
      !Number.isFinite(sessions_today)
    ) {
      return jsonWithCache({ available: false }, 200)
    }

    return jsonWithCache(
      {
        available: true,
        learners_total,
        learners_7d,
        formulas_mastered_total,
        sessions_today,
      },
      200
    )
  } catch {
    return jsonWithCache({ available: false }, 200)
  }
}
