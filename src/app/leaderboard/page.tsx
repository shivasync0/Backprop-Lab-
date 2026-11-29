import type { Metadata } from 'next'
import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { OptInLeaderboardPanel } from '@/components/leaderboard'
import type { LeaderboardEntry } from '@/lib/profile'
import { getOptInLeaderboard } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Opt-In Leaderboard',
  description:
    'Hidden-by-default leaderboard listing only learners who explicitly opted into public rankings.',
}

async function loadInitialEntries(): Promise<LeaderboardEntry[] | undefined> {
  try {
    return await getOptInLeaderboard({
      getAdminClient: () => createSupabaseAdminClient(),
      limit: 50,
    })
  } catch {
    return []
  }
}

export default async function LeaderboardPage() {
  const entries = await loadInitialEntries()

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        <section aria-labelledby="leaderboard-page-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="leaderboard-page-heading"
            title="OPT-IN LEADERBOARD"
            kicker="HIDDEN BY DEFAULT // ZERO SURVEILLANCE"
          />

          <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            <OptInLeaderboardPanel initialEntries={entries} />

            <div className="flex flex-wrap gap-4 border-t-3 border-border pt-4 font-mono text-label font-bold uppercase">
              <Link
                href="/settings"
                className="focus-ring inline-flex min-h-[44px] items-center underline underline-offset-4"
              >
                MANAGE OPT-IN IN SETTINGS →
              </Link>
              <Link
                href="/privacy"
                className="focus-ring inline-flex min-h-[44px] items-center underline underline-offset-4"
              >
                PRIVACY POLICY →
              </Link>
              <Link
                href="/dashboard"
                className="focus-ring inline-flex min-h-[44px] items-center underline underline-offset-4"
              >
                ← BACK TO DASHBOARD
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
