import { NextResponse } from 'next/server'
import { handleAdminAnalyticsRequest } from '@/lib/server/admin-analytics-service'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    return await handleAdminAnalyticsRequest(url.searchParams, {
      resolveUser: getUser,
      getAdminClient: () => createSupabaseAdminClient(),
    })
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'METRICS QUERY CRASHED. RELOAD /ADMIN OR WIDEN THE DATE RANGE.'
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
