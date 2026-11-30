import Link from 'next/link'
import { SectionHeader } from '@/components/layout'
import { ProgressBlock, Tag } from '@/components/ui'
import type { EarnedBadgeItem } from '@/lib/server/dashboard-service'
import type { PublicProfileData } from '@/lib/server/profile-service'
import { cn } from '@/lib/utils'
import { ShareProfileControls } from './ShareProfileControls'

export interface PublicProfileViewProps {
  profile: PublicProfileData
}

const STICKER_STYLES = [
  'bg-yellow text-on-yellow -rotate-2',
  'bg-green text-on-green rotate-2',
  'bg-blue text-on-blue -rotate-1',
] as const

function PublicBadgeSticker({ badge, index }: { badge: EarnedBadgeItem; index: number }) {
  const stickerStyle = STICKER_STYLES[index % STICKER_STYLES.length]!
  return (
    <div
      data-testid="public-badge-sticker"
      className="space-y-2 rounded-none border-3 border-border bg-paper p-3"
    >
      <div
        className={cn(
          'inline-block rounded-none border-3 border-border px-3 py-1.5 font-heading text-sm font-bold uppercase tracking-heading shadow-hard-sm',
          stickerStyle
        )}
      >
        ★ {badge.name}
      </div>
      <p className="font-serif text-prose text-ink">{badge.description}</p>
      <span className="block font-mono text-label uppercase text-ink">
        EARNED {badge.awardedAt.slice(0, 10)}
      </span>
    </div>
  )
}

/**
 * Public read-only profile page view rendered at `/u/[slug]`.
 * Contains strictly non-PII aggregate learning records.
 */
export function PublicProfileView({ profile }: PublicProfileViewProps) {
  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* ── BAND 0: PUBLIC HEADER, GIANT COUNT, STREAK & SHARE KIT ──────────── */}
        <section
          aria-labelledby="public-profile-heading"
          className="grid grid-cols-12 border-b-3 border-border"
        >
          <div className="col-span-12 space-y-6 border-b-3 border-border p-4 sm:p-8 lg:col-span-8 lg:border-b-0 lg:border-r-3 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                data-testid="public-display-name"
                className="font-mono text-label font-bold uppercase text-ink"
              >
                {profile.displayName} {'//'} @{profile.slug}
              </span>
              <div className="flex flex-wrap gap-2">
                <Tag variant="mastered">PUBLIC PROFILE</Tag>
                <Tag variant="default">SERVER VERIFIED</Tag>
              </div>
            </div>

            <div className="space-y-2">
              <h1
                id="public-profile-heading"
                data-testid="public-mastered-count"
                className="font-heading text-[3.5rem] font-bold uppercase leading-[0.9] tracking-[-0.04em] text-ink sm:text-[6rem] lg:text-[7.5rem]"
              >
                {profile.mastery.mastered} / {profile.mastery.total}
              </h1>
              <p className="font-mono text-label font-bold uppercase text-ink">
                FORMULAS MASTERED OUT OF {profile.mastery.total}
              </p>
            </div>

            <p className="max-w-prose font-serif text-prose text-ink">
              Mastered requires passing the server-graded 3-question check (at least 2 of 3), so
              every green block on this card is backed by verified submissions.
            </p>

            <ShareProfileControls
              slug={profile.slug}
              mastered={profile.mastery.mastered}
              total={profile.mastery.total}
              currentStreak={profile.streak.current}
            />
          </div>

          {/* Right rail: Streak + breakdown */}
          <div className="col-span-12 flex flex-col justify-between gap-6 p-4 sm:p-6 lg:col-span-4 lg:p-8">
            <div className="space-y-3">
              <span className="block font-mono text-label font-bold uppercase text-ink">
                ACTIVE STREAK
              </span>
              <div
                data-testid="public-streak-stamp"
                className="inline-flex -rotate-2 items-baseline gap-2 rounded-none border-3 border-border bg-yellow px-4 py-3 text-on-yellow shadow-hard"
              >
                <span className="font-heading text-h1 font-bold leading-none">
                  {profile.streak.current}
                </span>
                <span className="font-mono text-label font-bold uppercase">DAYS</span>
              </div>
            </div>

            <dl className="divide-y-3 divide-border border-3 border-border">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="font-mono text-label font-bold uppercase text-ink">
                  LONGEST STREAK
                </dt>
                <dd className="font-mono text-label font-bold uppercase text-ink">
                  {profile.streak.longest} DAYS
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="font-mono text-label font-bold uppercase text-ink">PRACTICED</dt>
                <dd className="font-mono text-label font-bold uppercase text-ink">
                  {profile.mastery.practiced}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="font-mono text-label font-bold uppercase text-ink">READ</dt>
                <dd className="font-mono text-label font-bold uppercase text-ink">
                  {profile.mastery.read}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* ── BAND 1: 20 SECTION PROGRESSBLOCKS ────────────────────────────────── */}
        <section aria-labelledby="public-sections-heading" className="border-b-3 border-border">
          <SectionHeader
            number={1}
            id="public-sections-heading"
            title="CURRICULUM PROGRESS"
            kicker="20 SECTIONS // MASTERED · PRACTICED · READ"
          />

          <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {profile.sections.map(({ section, cells, counts }) => (
                <Link
                  key={section.id}
                  href={`/learn/${section.id}`}
                  data-testid="public-section-card"
                  className="transition-interact focus-ring flex min-h-[14rem] flex-col justify-between gap-3 rounded-none border-3 border-border bg-paper p-4 shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm sm:aspect-square"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-label font-bold uppercase text-ink">
                        {section.paddedNumber} · {section.track.toUpperCase()}
                      </span>
                      <span className="font-mono text-label font-bold uppercase text-ink">
                        {counts.mastered}/{counts.total}
                      </span>
                    </div>
                    <h3 className="font-heading text-lg font-bold uppercase tracking-heading text-ink">
                      {section.title}
                    </h3>
                  </div>

                  <ProgressBlock
                    size="sm"
                    cells={cells.length > 0 ? cells : ['empty']}
                    label={
                      counts.total > 0
                        ? `${counts.mastered}/${counts.total} MASTERED`
                        : '0 AUTHORED YET'
                    }
                  />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── BAND 2: EARNED BADGES ────────────────────────────────────────────── */}
        <section aria-labelledby="public-badges-heading">
          <SectionHeader
            number={2}
            id="public-badges-heading"
            title="EARNED BADGES"
            kicker="STICKER COLLECTION // VERIFIED MILESTONES"
          />

          <div className="p-4 sm:p-6 lg:p-8">
            {profile.earnedBadges.length === 0 ? (
              <p className="font-mono text-label font-bold uppercase text-ink">
                NO BADGES YET. NO VERIFIED MILESTONES RECORDED.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {profile.earnedBadges.map((badge, index) => (
                  <PublicBadgeSticker key={badge.id} badge={badge} index={index} />
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-4 border-t-3 border-border pt-4 font-mono text-label font-bold uppercase">
              <Link
                href="/privacy"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                PRIVACY POLICY →
              </Link>
              <Link
                href="/terms"
                className="focus-ring inline-flex min-h-[44px] items-center text-ink underline underline-offset-4"
              >
                TERMS OF SERVICE →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
