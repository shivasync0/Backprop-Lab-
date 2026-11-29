import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import PrivacyPage from '@/app/privacy/page'
import { FirstVisitNotice, FIRST_VISIT_NOTICE_STORAGE_KEY } from '@/components/layout'
import { OptInLeaderboardPanel } from '@/components/leaderboard'
import { AccountPrivacyControls, ProfileSettingsForm } from '@/components/settings'
import { DELETE_ACCOUNT_CONFIRMATION } from '@/lib/profile'
import type { Database } from '@/types'

vi.mock('server-only', () => ({}))

import {
  deleteUserAccount,
  exportUserData,
  getOptInLeaderboard,
} from '@/lib/server/profile-service'

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('First-visit notice and /privacy documentation', () => {
  it('shows plain-language first-visit notice naming events, progress, and streaks and dismisses persistently', () => {
    const { unmount } = render(<FirstVisitNotice />)

    const notice = screen.getByTestId('first-visit-notice')
    expect(notice.textContent).toContain('events')
    expect(notice.textContent).toContain('progress')
    expect(notice.textContent).toContain('streaks')

    const privacyLink = screen.getByTestId('first-visit-privacy-link') as HTMLAnchorElement
    expect(privacyLink.getAttribute('href')).toBe('/privacy')

    fireEvent.click(screen.getByTestId('dismiss-first-visit-notice'))
    expect(screen.queryByTestId('first-visit-notice')).toBeNull()
    expect(window.localStorage.getItem(FIRST_VISIT_NOTICE_STORAGE_KEY)).toBe('1')

    unmount()
    render(<FirstVisitNotice />)
    expect(screen.queryByTestId('first-visit-notice')).toBeNull()
  })

  it('renders /privacy covering stored data, retention, and zero third-party trackers', () => {
    render(<PrivacyPage />)
    const text = document.body.textContent ?? ''

    expect(text).toContain('WHAT IS STORED')
    expect(text).toContain('profiles')
    expect(text).toContain('progress')
    expect(text).toContain('events')
    expect(text).toContain('quiz_attempts')
    expect(text).toContain('RETENTION')
    expect(text).toContain('Export my data')
    expect(text).toContain('Delete my account')
    expect(text).toContain('NO THIRD-PARTY TRACKERS')
    expect(text).toContain('zero third-party trackers')
  })
})

describe('Data export JSON, cascading account deletion, and server opt-in leaderboard', () => {
  it('exports JSON of profile, progress, events, and quiz_attempts for authenticated user', async () => {
    const unauth = await exportUserData({
      getAuthenticatedUser: async () => null,
      getAdminClient: () => ({}) as SupabaseClient<Database>,
    })
    expect(unauth.status).toBe(401)

    const mockAdmin = {
      from: (table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: 'u-1',
                    display_name: 'Ada',
                    public_slug: 'ada',
                    is_public: false,
                    leaderboard_opt_in: false,
                    timezone: 'Asia/Kolkata',
                    created_at: '2026-11-01T00:00:00Z',
                  },
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'progress') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [{ formula_id: 'cross-entropy', status: 'mastered', quiz_best: 3 }],
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'events') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [{ id: 1, formula_id: 'cross-entropy', type: 'read_complete' }],
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'quiz_attempts') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [{ id: 'qa-1', formula_id: 'cross-entropy', score: 3, passed: true }],
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'streaks') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { current: 5, longest: 7 }, error: null }),
              }),
            }),
          }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [{ badge_id: 'first-mastery', awarded_at: '2026-11-10T00:00:00Z' }],
                  error: null,
                }),
              }),
            }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    const ok = await exportUserData(
      {
        getAuthenticatedUser: async () => ({ id: 'u-1' }),
        getAdminClient: () => mockAdmin,
      },
      new Date('2026-11-29T12:00:00Z')
    )

    expect(ok.status).toBe(200)
    expect(ok.body.exportedAt).toBe('2026-11-29T12:00:00.000Z')
    expect(ok.body.profile).toBeTruthy()
    expect(Array.isArray(ok.body.progress)).toBe(true)
    expect(Array.isArray(ok.body.events)).toBe(true)
    expect(Array.isArray(ok.body.quiz_attempts)).toBe(true)
  })

  it('requires exact typed confirmation before calling auth.admin.deleteUser', async () => {
    const deleteUserMock = vi.fn(async () => ({ data: { user: null }, error: null }))
    const mockAdmin = {
      auth: {
        admin: {
          deleteUser: deleteUserMock,
        },
      },
    } as unknown as SupabaseClient<Database>

    const unauth = await deleteUserAccount(
      { confirmation: DELETE_ACCOUNT_CONFIRMATION },
      {
        getAuthenticatedUser: async () => null,
        getAdminClient: () => mockAdmin,
      }
    )
    expect(unauth.status).toBe(401)
    expect(deleteUserMock).not.toHaveBeenCalled()

    const wrongConfirm = await deleteUserAccount(
      { confirmation: 'delete' },
      {
        getAuthenticatedUser: async () => ({ id: 'u-del-1' }),
        getAdminClient: () => mockAdmin,
      }
    )
    expect(wrongConfirm.status).toBe(400)
    expect(deleteUserMock).not.toHaveBeenCalled()

    const confirmed = await deleteUserAccount(
      { confirmation: DELETE_ACCOUNT_CONFIRMATION },
      {
        getAuthenticatedUser: async () => ({ id: 'u-del-1' }),
        getAdminClient: () => mockAdmin,
      }
    )
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.deleted).toBe(true)
    expect(deleteUserMock).toHaveBeenCalledWith('u-del-1')
  })

  it('queries opt-in leaderboard safely and hides private profile slugs', async () => {
    const mockAdmin = {
      rpc: vi.fn(async () => ({
        data: [
          {
            rank_position: 1,
            display_name: 'alice@secret.com',
            public_slug: 'alice',
            is_public: false,
            mastered_count: 14,
            current_streak: 9,
            longest_streak: 12,
          },
          {
            rank_position: 2,
            display_name: 'Ada Lovelace',
            public_slug: 'ada',
            is_public: true,
            mastered_count: 10,
            current_streak: 4,
            longest_streak: 4,
          },
        ],
        error: null,
      })),
    } as unknown as SupabaseClient<Database>

    const entries = await getOptInLeaderboard({ getAdminClient: () => mockAdmin, limit: 25 })
    expect(entries).toHaveLength(2)
    expect(entries[0]).toEqual({
      rank: 1,
      displayName: '@alice', // email stripped cleanly!
      publicSlug: null, // hidden because is_public=false
      isPublic: false,
      masteredCount: 14,
      currentStreak: 9,
      longestStreak: 12,
    })
    expect(entries[1]!.publicSlug).toBe('ada')
  })
})

describe('Settings export/delete controls & hidden-by-default leaderboard UI', () => {
  it('supports JSON export download and enforces typed confirmation for account deletion', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/profile/export') {
        return new Response(
          JSON.stringify({
            profile: { id: 'u1' },
            progress: [],
            events: [],
            quiz_attempts: [],
          }),
          { status: 200 }
        )
      }
      if (url === '/api/profile' && init?.method === 'DELETE') {
        return new Response(JSON.stringify({ deleted: true }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: 'unexpected' }), { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const createObjectUrlSpy = vi.fn(() => 'blob:user-export')
    const revokeObjectUrlSpy = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlSpy, configurable: true })
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlSpy, configurable: true })

    render(<AccountPrivacyControls />)

    fireEvent.click(screen.getByTestId('export-my-data-button'))
    await waitFor(() => {
      expect(screen.getByTestId('export-data-success')).toBeTruthy()
    })
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1)

    const deleteBtn = screen.getByTestId('delete-account-button') as HTMLButtonElement
    const confirmInput = screen.getByTestId('delete-confirmation-input') as HTMLInputElement

    expect(deleteBtn.disabled).toBe(true)
    fireEvent.change(confirmInput, { target: { value: 'wrong text' } })
    expect(deleteBtn.disabled).toBe(true)

    fireEvent.change(confirmInput, { target: { value: DELETE_ACCOUNT_CONFIRMATION } })
    expect(deleteBtn.disabled).toBe(false)

    fireEvent.click(deleteBtn)
    await waitFor(() => {
      expect(screen.getByTestId('account-deleted-confirmation')).toBeTruthy()
    })
  })

  it('includes leaderboard opt-in switch defaulted off in ProfileSettingsForm', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        profile: {
          display_name: 'Ada',
          public_slug: 'ada-lovelace',
          is_public: false,
          leaderboard_opt_in: true,
          timezone: 'Asia/Kolkata',
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <ProfileSettingsForm
        initialProfile={{
          display_name: 'Ada',
          public_slug: 'ada-lovelace',
          is_public: false,
          leaderboard_opt_in: false,
          timezone: 'Asia/Kolkata',
        }}
        masteredCount={1}
        totalFormulas={2}
        currentStreak={3}
      />
    )

    const switchEl = screen.getByTestId('leaderboard-opt-in-switch') as HTMLInputElement
    expect(switchEl.checked).toBe(false)
    fireEvent.click(switchEl)
    expect(switchEl.checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /SAVE SETTINGS/i }))

    await waitFor(() => {
      expect(screen.getByTestId('settings-saved')).toBeTruthy()
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/profile',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          display_name: 'Ada',
          public_slug: 'ada-lovelace',
          is_public: false,
          leaderboard_opt_in: true,
        }),
      })
    )
  })

  it('keeps OptInLeaderboardPanel hidden by default until toggled open', () => {
    render(
      <OptInLeaderboardPanel
        initialEntries={[
          {
            rank: 1,
            displayName: 'Ada Lovelace',
            publicSlug: 'ada-lovelace',
            isPublic: true,
            masteredCount: 14,
            currentStreak: 9,
            longestStreak: 12,
          },
        ]}
      />
    )

    expect(screen.queryByTestId('leaderboard-table')).toBeNull()
    const toggle = screen.getByTestId('leaderboard-toggle-button')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const table = screen.getByTestId('leaderboard-table')
    expect(table.textContent).toContain('Ada Lovelace')
    expect(table.textContent).toContain('14')
  })
})
