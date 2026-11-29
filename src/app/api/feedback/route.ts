import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { handleFeedbackSubmission } from '@/lib/server/feedback-service'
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

  const forwardedFor = request.headers.get('x-forwarded-for') ?? 'unknown'
  const clientIp = forwardedFor.split(',')[0]?.trim() || 'unknown'

  return handleFeedbackSubmission(body, {
    resolveUser: getUser,
    getAdminClient: () => createSupabaseAdminClient(),
    clientIp,
  })
}
