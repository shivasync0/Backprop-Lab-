import type { Metadata } from 'next'
import Link from 'next/link'
import { ReadableModeToggle, SectionHeader } from '@/components/layout'
import { AccountPrivacyControls, ProfileSettingsForm } from '@/components/settings'
import { FORMULAS_INDEX } from '@/lib/generated'
import { getUser } from '@/lib/server/auth'
import { getDashboardDataForUser } from '@/lib/server/dashboard-service'
import { getOwnProfileSettings, type ProfileSettingsRecord } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Profile Settings',
  description: 'Configure your display name, public URL slug, and opt-in public progress card.',
}

interface SettingsSnapshot {
  profile: ProfileSettingsRecord
  masteredCount: number
  totalFormulas: number
  currentStreak: number
}

async function loadSettingsSnapshot(): Promise<SettingsSnapshot> {
  const fallback: SettingsSnapshot = {
    profile: {
      display_name: '',
      public_slug: '',
      is_public: false,
      leaderboard_opt_in: false,
      timezone: 'Asia/Kolkata',
    },
    masteredCount: 0,
    totalFormulas: FORMULAS_INDEX.length,
    currentStreak: 0,
  }

  try {
    const user = await getUser()
    if (!user) return fallback

    const admin = createSupabaseAdminClient()
    const [profileRes, dashboardData] = await Promise.all([
      getOwnProfileSettings({
        getAuthenticatedUser: async () => ({ id: user.id }),
        getAdminClient: () => admin,
      }),
      getDashboardDataForUser({
        getAuthenticatedUser: async () => ({ id: user.id }),
        getAdminClient: () => admin,
      }),
    ])

    return {
      profile:
        profileRes.status === 200 && profileRes.body.profile
          ? (profileRes.body.profile as ProfileSettingsRecord)
          : fallback.profile,
      masteredCount: dashboardData.mastery.mastered,
      totalFormulas: dashboardData.mastery.total,
      currentStreak: dashboardData.streak.current,
    }
  } catch {
    return fallback
  }
}

export default async function SettingsPage() {
  const snapshot = await loadSettingsSnapshot()

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        <section aria-labelledby="settings-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="settings-heading"
            title="PUBLIC PROFILE SETTINGS"
            kicker="OPT-IN SHARING // DISPLAY NAME & SLUG"
          />

          <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            <ProfileSettingsForm
              initialProfile={snapshot.profile}
              masteredCount={snapshot.masteredCount}
              totalFormulas={snapshot.totalFormulas}
              currentStreak={snapshot.currentStreak}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t-3 border-border pt-4">
              <div className="space-y-1">
                <p className="font-hand text-label font-bold text-ink">READABILITY PREFERENCE</p>
                <p className="font-serif text-prose text-ink">
                  Swap handwriting headings and labels to a clean sans-serif font across every page.
                </p>
              </div>
              <ReadableModeToggle />
            </div>

            <div className="flex flex-wrap gap-4 border-t-3 border-border pt-4 font-mono text-label font-bold uppercase">
              <Link
                href="/privacy"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline-offset-4 hover:underline"
              >
                PRIVACY &amp; RETENTION POLICY →
              </Link>
              <Link
                href="/leaderboard"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline-offset-4 hover:underline"
              >
                OPT-IN LEADERBOARD →
              </Link>
              <Link
                href="/dashboard"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline-offset-4 hover:underline"
              >
                ← BACK TO DASHBOARD
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="account-privacy-heading">
          <SectionHeader
            number={2}
            id="account-privacy-heading"
            title="DATA EXPORT &amp; ACCOUNT DELETION"
            kicker="PORTABLE JSON ARCHIVE // CASCADE DELETE AUTH USER"
          />

          <div className="p-4 sm:p-6 lg:p-8">
            <AccountPrivacyControls />
          </div>
        </section>
      </div>
    </main>
  )
}
