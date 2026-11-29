'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button, Tag } from '@/components/ui'
import type { LeaderboardEntry } from '@/lib/profile'

export interface OptInLeaderboardPanelProps {
  initialEntries?: LeaderboardEntry[]
}

/**
 * Opt-in learner leaderboard that starts HIDDEN / collapsed by default so competition
 * never intrudes on study focus unless the user explicitly expands it.
 */
export function OptInLeaderboardPanel({ initialEntries }: OptInLeaderboardPanelProps) {
  const [revealed, setRevealed] = useState(false)
  const [entries, setEntries] = useState<LeaderboardEntry[]>(initialEntries ?? [])
  const [loading, setLoading] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(initialEntries !== undefined)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleToggle() {
    const nextRevealed = !revealed
    setRevealed(nextRevealed)

    if (nextRevealed && !hasLoaded && !loading) {
      setLoading(true)
      setErrorMsg(null)
      try {
        const res = await fetch('/api/leaderboard', { method: 'GET', cache: 'no-store' })
        const json = (await res.json()) as { entries?: LeaderboardEntry[]; error?: string }
        if (!res.ok) {
          setErrorMsg(
            json.error ?? `LEADERBOARD DID NOT LOAD (HTTP ${res.status}). TOGGLE AGAIN IN A MOMENT.`
          )
        } else {
          setEntries(json.entries ?? [])
          setHasLoaded(true)
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'NETWORK ERROR. CHECK YOUR CONNECTION AND REOPEN THE BOARD.'
        )
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <section
      data-testid="opt-in-leaderboard-panel"
      aria-labelledby="opt-in-leaderboard-heading"
      className="space-y-4 rounded-none border-3 border-border bg-paper p-4 shadow-hard sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Tag variant="default">OPT-IN ONLY</Tag>
            <span className="font-mono text-label font-bold uppercase text-ink">
              HIDDEN BY DEFAULT
            </span>
          </div>
          <h3
            id="opt-in-leaderboard-heading"
            className="font-heading text-h3 font-bold uppercase tracking-heading text-ink"
          >
            OPT-IN LEARNER LEADERBOARD
          </h3>
          <p className="max-w-prose font-serif text-prose text-ink">
            Rankings stay collapsed until you choose to inspect them, and list only learners who
            explicitly enabled <code>leaderboard_opt_in</code> in{' '}
            <Link href="/settings" className="focus-ring font-bold underline underline-offset-4">
              Settings
            </Link>
            .
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={revealed}
          data-testid="leaderboard-toggle-button"
          onClick={() => void handleToggle()}
        >
          {revealed ? 'HIDE LEADERBOARD' : 'SHOW OPT-IN LEADERBOARD'}
        </Button>
      </div>

      {revealed && (
        <div data-testid="leaderboard-revealed-content" className="border-t-3 border-border pt-4">
          {loading ? (
            <p className="font-mono text-label uppercase text-ink">LOADING OPTED-IN LEARNERS…</p>
          ) : errorMsg ? (
            <div
              role="alert"
              className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
            >
              {errorMsg}
            </div>
          ) : entries.length === 0 ? (
            <div
              data-testid="leaderboard-empty-state"
              className="rounded-none border-3 border-border bg-paper p-4 font-mono text-label uppercase text-ink"
            >
              NO LEARNERS ON THE BOARD YET. OPT IN UNDER SETTINGS TO PUBLISH YOUR COUNT.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-none border-3 border-border">
              <table
                data-testid="leaderboard-table"
                className="w-full border-collapse text-left font-mono text-label uppercase"
              >
                <thead>
                  <tr className="border-b-3 border-border bg-band text-on-band">
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">LEARNER</th>
                    <th className="px-3 py-2">MASTERED</th>
                    <th className="px-3 py-2">STREAK</th>
                    <th className="px-3 py-2">LONGEST</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr
                      key={`${entry.rank}-${entry.displayName}`}
                      className="border-b-2 border-border last:border-b-0"
                    >
                      <td className="px-3 py-2 font-bold">#{entry.rank}</td>
                      <td className="px-3 py-2 font-bold">
                        {entry.isPublic && entry.publicSlug ? (
                          <Link
                            href={`/u/${entry.publicSlug}`}
                            className="focus-ring underline underline-offset-4"
                          >
                            {entry.displayName}
                          </Link>
                        ) : (
                          <span>{entry.displayName}</span>
                        )}
                      </td>
                      <td className="px-3 py-2">{entry.masteredCount}</td>
                      <td className="px-3 py-2">{entry.currentStreak} DAYS</td>
                      <td className="px-3 py-2">{entry.longestStreak} DAYS</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
