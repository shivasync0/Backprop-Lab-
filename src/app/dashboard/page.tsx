import type { Metadata } from 'next'
import { DashboardControlPanel } from '@/components/dashboard'
import { getUser } from '@/lib/server/auth'
import {
  buildEmptyDashboardData,
  getDashboardDataForUser,
  type DashboardData,
} from '@/lib/server/dashboard-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dashboard',
  description:
    'Brutalist learning control panel tracking mastered formulas, 20-section ProgressBlocks, 52-week timezone heatmap, streaks, reviews, and badges.',
}

async function loadDashboardSnapshot(): Promise<DashboardData> {
  try {
    return await getDashboardDataForUser({
      getAuthenticatedUser: async () => {
        const user = await getUser()
        return user ? { id: user.id } : null
      },
      getAdminClient: () => createSupabaseAdminClient(),
    })
  } catch {
    return buildEmptyDashboardData()
  }
}

export default async function DashboardPage() {
  const data = await loadDashboardSnapshot()
  return <DashboardControlPanel data={data} />
}
