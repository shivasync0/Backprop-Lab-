import { NextResponse } from 'next/server'
import { getOptInLeaderboard } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET() {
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
