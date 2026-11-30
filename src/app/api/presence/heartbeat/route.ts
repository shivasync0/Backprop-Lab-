import { getUser } from '@/lib/server/auth'
import { handlePresenceHeartbeat } from '@/lib/server/presence-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function POST() {
  return handlePresenceHeartbeat({
    resolveUser: getUser,
    getAdminClient: () => createSupabaseAdminClient(),
  })
}
