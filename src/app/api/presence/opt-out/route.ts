import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { handlePresenceOptOut } from '@/lib/server/presence-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'INVALID JSON BODY.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return handlePresenceOptOut(body, {
    resolveUser: getUser,
    getAdminClient: () => createSupabaseAdminClient(),
  })
}
