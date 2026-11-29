import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import {
  deleteUserAccount,
  getOwnProfileSettings,
  updateOwnProfileSettings,
} from '@/lib/server/profile-service'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'
import { createSupabaseServerClient } from '@/lib/server/supabaseServer'

export const dynamic = 'force-dynamic'

export async function GET() {
  const res = await getOwnProfileSettings({
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(res.body, { status: res.status })
}

export async function PATCH(request: NextRequest) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'MALFORMED JSON BODY. CHECK SETTINGS PAYLOAD AND SAVE AGAIN.' },
      { status: 400 }
    )
  }

  const user = await getUser()
  if (user) {
    const limit = checkRateLimit(`profile-patch:${user.id}`, {
      maxRequests: 15,
      windowMs: 60_000,
    })
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'TOO MANY PROFILE UPDATES. WAIT A MINUTE AND SAVE AGAIN.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }
  }

  const res = await updateOwnProfileSettings(rawBody, {
    getAuthenticatedUser: async () => (user ? { id: user.id } : null),
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(res.body, { status: res.status })
}

export async function DELETE(request: NextRequest) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'MALFORMED JSON BODY. CHECK SETTINGS PAYLOAD AND SAVE AGAIN.' },
      { status: 400 }
    )
  }

  const user = await getUser()
  if (user) {
    const limit = checkRateLimit(`profile-delete:${user.id}`, {
      maxRequests: 5,
      windowMs: 60_000,
    })
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'TOO MANY DELETION REQUESTS. WAIT A MINUTE AND TRY AGAIN.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }
  }

  const res = await deleteUserAccount(rawBody, {
    getAuthenticatedUser: async () => (user ? { id: user.id } : null),
    getAdminClient: () => createSupabaseAdminClient(),
  })

  if (res.status === 200) {
    try {
      const serverClient = createSupabaseServerClient()
      await serverClient?.auth.signOut({ scope: 'local' })
    } catch {
      // Ignore cookie clearing failures after auth user is already deleted
    }
  }

  return NextResponse.json(res.body, {
    status: res.status,
    headers: { 'Cache-Control': 'no-store' },
  })
}
