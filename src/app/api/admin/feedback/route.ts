import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { handleAdminFeedbackList } from '@/lib/server/feedback-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return await handleAdminFeedbackList({
      resolveUser: getUser,
      getAdminClient: () => createSupabaseAdminClient(),
    })
  } catch {
    return NextResponse.json(
      { error: 'FAILED TO LOAD ADMIN FEEDBACK.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
