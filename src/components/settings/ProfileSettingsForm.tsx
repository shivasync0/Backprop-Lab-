'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ShareProfileControls } from '@/components/profile/ShareProfileControls'
import { Button, Tag } from '@/components/ui'
import { Input } from '@/components/ui/Input'
import { normalizeSlugInput } from '@/lib/profile'
import type { ProfileSettingsRecord } from '@/lib/server/profile-service'

export interface ProfileSettingsFormProps {
  initialProfile: ProfileSettingsRecord
  masteredCount: number
  totalFormulas: number
  currentStreak: number
}

/**
 * Interactive settings form allowing a user to configure `display_name`,
 * choose a unique `public_slug`, toggle `is_public`, and copy/share `/u/[slug]`.
 */
export function ProfileSettingsForm({
  initialProfile,
  masteredCount,
  totalFormulas,
  currentStreak,
}: ProfileSettingsFormProps) {
  const [displayName, setDisplayName] = useState(initialProfile.display_name)
  const [publicSlug, setPublicSlug] = useState(initialProfile.public_slug)
  const [isPublic, setIsPublic] = useState(initialProfile.is_public)
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(
    Boolean(initialProfile.leaderboard_opt_in)
  )
  const [savedProfile, setSavedProfile] = useState<ProfileSettingsRecord>(initialProfile)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [savedBanner, setSavedBanner] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErrorMsg(null)
    setSavedBanner(false)

    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: displayName,
          public_slug: publicSlug,
          is_public: isPublic,
          leaderboard_opt_in: leaderboardOptIn,
        }),
      })

      const json = (await res.json()) as {
        profile?: ProfileSettingsRecord
        error?: string
      }

      if (!res.ok || !json.profile) {
        setErrorMsg(
          json.error ?? `SETTINGS NOT SAVED (HTTP ${res.status}). CHECK YOUR FIELDS AND SAVE AGAIN.`
        )
        setSaving(false)
        return
      }

      setDisplayName(json.profile.display_name)
      setPublicSlug(json.profile.public_slug)
      setIsPublic(json.profile.is_public)
      if (typeof json.profile.leaderboard_opt_in === 'boolean') {
        setLeaderboardOptIn(json.profile.leaderboard_opt_in)
      }
      setSavedProfile(json.profile)
      setSavedBanner(true)
      setSaving(false)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'NETWORK ERROR. CHECK YOUR CONNECTION AND SAVE SETTINGS AGAIN.'
      )
      setSaving(false)
    }
  }

  return (
    <div data-testid="profile-settings-form" className="space-y-8">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Input
            label="DISPLAY NAME"
            name="display_name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ada Lovelace"
            hint="SHOWN ON /U/[SLUG] AND OPEN GRAPH IMAGE IN MONO"
            required
          />

          <div className="space-y-2">
            <Input
              label="PUBLIC SLUG"
              name="public_slug"
              value={publicSlug}
              onChange={(e) => setPublicSlug(normalizeSlugInput(e.target.value))}
              placeholder="ada-lovelace"
              hint={`PUBLIC URL: /u/${publicSlug || 'your-slug'}`}
              required
            />
            <button
              type="button"
              onClick={() => setPublicSlug(normalizeSlugInput(displayName))}
              className="focus-ring inline-flex min-h-[44px] items-center font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              GENERATE SLUG FROM DISPLAY NAME
            </button>
          </div>
        </div>

        {/* Opt-in public toggle */}
        <div className="rounded-none border-3 border-border bg-paper p-4">
          <label className="flex min-h-[44px] cursor-pointer flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block font-mono text-label font-bold uppercase text-ink">
                OPT-IN PUBLIC PROFILE (IS_PUBLIC)
              </span>
              <span className="block max-w-prose font-serif text-prose text-ink">
                When off, <code>/u/{publicSlug || 'slug'}</code> and its Open Graph image return
                HTTP 404. Only mastered counts, section ProgressBlocks, streak, and badges are ever
                shown when public.
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <input
                type="checkbox"
                role="switch"
                name="is_public"
                aria-checked={isPublic}
                aria-label="Enable public profile"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="focus-ring h-6 w-6 cursor-pointer accent-[#00E676]"
              />
              <Tag variant={isPublic ? 'mastered' : 'default'}>
                {isPublic ? 'PUBLIC' : 'PRIVATE (404)'}
              </Tag>
            </div>
          </label>
        </div>

        {/* Opt-in leaderboard toggle */}
        <div className="rounded-none border-3 border-border bg-paper p-4">
          <label className="flex min-h-[44px] cursor-pointer flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block font-mono text-label font-bold uppercase text-ink">
                OPT-IN LEADERBOARD (LEADERBOARD_OPT_IN)
              </span>
              <span className="block max-w-prose font-serif text-prose text-ink">
                Hidden by default. Only enable this if you want your public handle, mastered count,
                and streak listed in the opt-in leaderboard.
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <input
                type="checkbox"
                role="switch"
                name="leaderboard_opt_in"
                data-testid="leaderboard-opt-in-switch"
                aria-checked={leaderboardOptIn}
                aria-label="Enable opt-in leaderboard"
                checked={leaderboardOptIn}
                onChange={(e) => setLeaderboardOptIn(e.target.checked)}
                className="focus-ring h-6 w-6 cursor-pointer accent-[#00E676]"
              />
              <Tag variant={leaderboardOptIn ? 'mastered' : 'default'}>
                {leaderboardOptIn ? 'OPTED IN' : 'HIDDEN BY DEFAULT'}
              </Tag>
            </div>
          </label>
        </div>

        {errorMsg && (
          <div
            role="alert"
            data-testid="settings-error"
            className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
          >
            {errorMsg}
          </div>
        )}

        {savedBanner && (
          <div
            role="status"
            data-testid="settings-saved"
            className="rounded-none border-3 border-border bg-green p-3 font-mono text-label font-bold uppercase text-on-green"
          >
            SETTINGS SAVED.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'SAVING…' : 'SAVE SETTINGS'}
          </Button>

          {savedProfile.is_public && savedProfile.public_slug && (
            <Link
              href={`/u/${savedProfile.public_slug}`}
              className="focus-ring font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
            >
              VIEW PUBLIC PAGE /U/{savedProfile.public_slug} →
            </Link>
          )}
        </div>
      </form>

      {savedProfile.is_public && savedProfile.public_slug && (
        <section
          aria-label="Share your public progress profile"
          className="space-y-4 rounded-none border-3 border-border bg-paper p-5"
        >
          <p className="font-mono text-label font-bold uppercase text-ink">
            PUBLIC PROFILE LIVE AT /U/{savedProfile.public_slug}
          </p>
          <ShareProfileControls
            slug={savedProfile.public_slug}
            mastered={masteredCount}
            total={totalFormulas}
            currentStreak={currentStreak}
          />
        </section>
      )}
    </div>
  )
}
