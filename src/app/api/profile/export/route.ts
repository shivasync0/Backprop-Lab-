import { NextResponse } from 'next/server'
import { getUser } from '@/lib/server/auth'
import { exportUserData } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET() {
  const res = await exportUserData({
    getAuthenticatedUser: async () => {
      const user = await getUser()
      return user ? { id: user.id } : null
    },
    getAdminClient: () => createSupabaseAdminClient(),
  })

  if (res.status !== 200) {
    return NextResponse.json(res.body, {
      status: res.status,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  return new NextResponse(JSON.stringify(res.body, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="backprop-lab-data-export.json"',
      'Cache-Control': 'no-store',
    },
  })
}
