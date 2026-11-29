import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { getOwnProfileSettings, updateOwnProfileSettings } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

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
    return NextResponse.json({ error: 'Malformed JSON body' }, { status: 400 })
  }

  const res = await updateOwnProfileSettings(rawBody, {
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  return NextResponse.json(res.body, { status: res.status })
}
