import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import {
  handleAdminFeedbackList,
  handleAdminFeedbackMarkHandled,
} from '@/lib/server/feedback-service'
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

export async function PATCH(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'INVALID JSON BODY.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  try {
    return await handleAdminFeedbackMarkHandled(body, {
      resolveUser: getUser,
      getAdminClient: () => createSupabaseAdminClient(),
    })
  } catch {
    return NextResponse.json(
      { error: 'FAILED TO UPDATE FEEDBACK.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
