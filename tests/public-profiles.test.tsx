import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { buildSectionProgressSummaries } from '@/lib/dashboard'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import {
  buildPublicProfileShareCopy,
  isValidPublicSlug,
  normalizeSlugInput,
  profileSettingsSchema,
  selectTopSectionProgressBlocks,
} from '@/lib/profile'
import { ProfileSettingsForm } from '@/components/settings'
import { PublicProfileView, ShareProfileControls } from '@/components/profile'
import type { Database } from '@/types'

vi.mock('server-only', () => ({}))
vi.mock('next/og', () => ({
  ImageResponse: class MockImageResponse extends Response {
    element: unknown
    ogOptions: unknown
    constructor(element: unknown, options: Record<string, unknown> = {}) {
      super('mock-png', {
        status: 200,
        headers: { 'content-type': 'image/png' },
      })
      this.element = element
      this.ogOptions = options
    }
  },
}))

import {
  getOwnProfileSettings,
  getPublicProfileBySlug,
  updateOwnProfileSettings,
} from '@/lib/server/profile-service'
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  createPublicProfileImageResponse,
  renderPublicProfileOgElement,
} from '@/lib/og/publicProfileOg'

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('Profile validation, slug sanitization, share copy & top-3 sections', () => {
  it('validates display_name, slug format, reserved words, and is_public', () => {
    expect(
      profileSettingsSchema.safeParse({
        display_name: 'Ada Lovelace',
        public_slug: 'ada-lovelace',
        is_public: true,
      }).success
    ).toBe(true)

    expect(
      profileSettingsSchema.safeParse({ display_name: '', public_slug: 'ada', is_public: false })
        .success
    ).toBe(false)
    expect(
      profileSettingsSchema.safeParse({ display_name: 'Ada', public_slug: 'ab', is_public: false })
        .success
    ).toBe(false)
    expect(
      profileSettingsSchema.safeParse({
        display_name: 'Ada',
        public_slug: 'settings',
        is_public: true,
      }).success
    ).toBe(false)
    expect(
      profileSettingsSchema.safeParse({
        display_name: 'Ada',
        public_slug: 'Bad Slug!',
        is_public: true,
      }).success
    ).toBe(false)

    expect(normalizeSlugInput('  Ada Lovelace @ 2026! ')).toBe('ada-lovelace-2026')
    expect(isValidPublicSlug('ada-lovelace')).toBe(true)
    expect(isValidPublicSlug('admin')).toBe(false)
  })

  it('selects top 3 section ProgressBlocks ordered by mastered count, activity, and curriculum order', () => {
    const sections = buildSectionProgressSummaries(SECTIONS_INDEX, FORMULAS_INDEX, [
      { formula_id: 'scaled-dot-product-attention', status: 'mastered' },
      { formula_id: 'cross-entropy', status: 'read' },
    ])

    const top3 = selectTopSectionProgressBlocks(sections, 3)
    expect(top3).toHaveLength(3)
    expect(top3[0]!.section.id).toBe('attention-mechanisms')
    expect(top3[1]!.section.id).toBe('probability-and-entropy')
    expect(top3[2]!.section.id).toBe('tensors-and-norms')
  })

  it('builds canonical share link and prefilled social post text', () => {
    const share = buildPublicProfileShareCopy({
      origin: 'https://backproplab.com/',
      slug: 'ada-lovelace',
      mastered: 14,
      total: 73,
      currentStreak: 9,
    })
    expect(share.profileUrl).toBe('https://backproplab.com/u/ada-lovelace')
    expect(share.postText).toContain('14/73')
    expect(share.postText).toContain('9-day streak')
    expect(share.postText).toContain('https://backproplab.com/u/ada-lovelace')
    expect(share.xShareUrl).toContain('https://twitter.com/intent/tweet?text=')
  })
})

describe('Profile settings API & public profile lookup', () => {
  it('enforces auth, validates slug conflicts (409), and updates display_name/slug/is_public', async () => {
    const unauth = await getOwnProfileSettings({
      getAuthenticatedUser: async () => null,
      getAdminClient: () => ({}) as SupabaseClient<Database>,
    })
    expect(unauth.status).toBe(401)

    const conflictAdmin = {
      from: () => ({
        upsert: () => ({
          select: () => ({
            single: async () => ({
              data: null,
              error: { code: '23505', message: 'duplicate key' },
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>

    const conflictRes = await updateOwnProfileSettings(
      { display_name: 'Ada', public_slug: 'taken-slug', is_public: true },
      {
        getAuthenticatedUser: async () => ({ id: 'u1' }),
        getAdminClient: () => conflictAdmin,
      }
    )
    expect(conflictRes.status).toBe(409)

    const okAdmin = {
      from: () => ({
        upsert: () => ({
          select: () => ({
            single: async () => ({
              data: {
                display_name: 'Ada Lovelace',
                public_slug: 'ada-lovelace',
                is_public: true,
                timezone: 'Asia/Kolkata',
              },
              error: null,
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>

    const okRes = await updateOwnProfileSettings(
      { display_name: 'Ada Lovelace', public_slug: 'ada-lovelace', is_public: true },
      {
        getAuthenticatedUser: async () => ({ id: 'u1' }),
        getAdminClient: () => okAdmin,
      }
    )
    expect(okRes.status).toBe(200)
    expect(okRes.body.profile).toEqual({
      display_name: 'Ada Lovelace',
      public_slug: 'ada-lovelace',
      is_public: true,
      timezone: 'Asia/Kolkata',
    })
  })

  it('returns null (404) for non-public profiles and excludes all private data for public profiles', async () => {
    const privateAdmin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>

    expect(
      await getPublicProfileBySlug('private-user', { getAdminClient: () => privateAdmin })
    ).toBeNull()

    const publicAdmin = {
      from: (table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: 'secret-uuid-1234',
                      display_name: 'Grace Hopper',
                      public_slug: 'grace-hopper',
                      is_public: true,
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'progress') {
          return {
            select: () => ({
              eq: async () => ({
                data: [{ formula_id: 'cross-entropy', status: 'mastered' }],
                error: null,
              }),
            }),
          }
        }
        if (table === 'streaks') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { current: 12, longest: 20 }, error: null }),
              }),
            }),
          }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [{ badge_id: 'first-mastery', awarded_at: '2026-11-28T10:00:00Z' }],
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'badges') {
          return {
            select: async () => ({
              data: [
                {
                  id: 'first-mastery',
                  name: 'FIRST BLOOD',
                  description: 'Passed your first server-graded mastery check.',
                },
              ],
              error: null,
            }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    const profile = await getPublicProfileBySlug('grace-hopper', {
      getAdminClient: () => publicAdmin,
    })

    expect(profile).not.toBeNull()
    expect(profile!.displayName).toBe('Grace Hopper')
    expect(profile!.slug).toBe('grace-hopper')
    expect(profile!.mastery.mastered).toBe(1)
    expect(profile!.sections).toHaveLength(20)
    expect(profile!.topSections).toHaveLength(3)
    expect(profile!.streak).toEqual({ current: 12, longest: 20 })
    expect(profile!.earnedBadges[0]!.name).toBe('FIRST BLOOD')

    // Verify NO private user UUID, email, timezone, freeze balance, or events leak
    const serialized = JSON.stringify(profile)
    expect(serialized).not.toContain('secret-uuid-1234')
    expect(serialized).not.toContain('timezone')
    expect(serialized).not.toContain('freezes')
    expect(serialized).not.toContain('next_review_at')
  })
})

describe('Open Graph ImageResponse (1200x630 brutalist card)', () => {
  it('renders brutalist OG markup and outputs valid 1200x630 PNG via next/og ImageResponse', async () => {
    const sections = buildSectionProgressSummaries(SECTIONS_INDEX, FORMULAS_INDEX, [
      { formula_id: 'cross-entropy', status: 'mastered' },
    ])
    const profile = {
      slug: 'ada-lovelace',
      displayName: 'Ada Lovelace',
      mastery: { mastered: 1, practiced: 0, read: 0, unseen: 1, total: 2 },
      sections,
      topSections: selectTopSectionProgressBlocks(sections, 3),
      streak: { current: 7, longest: 7 },
      earnedBadges: [
        {
          id: 'first-mastery',
          name: 'FIRST BLOOD',
          description: 'Passed first check.',
          awardedAt: '2026-11-29T10:00:00Z',
        },
      ],
    }

    const elementJson = JSON.stringify(renderPublicProfileOgElement(profile))
    expect(elementJson).toContain('#FBF7EE') // notebook paper background
    expect(elementJson).toContain('#1F2A44') // pen-ink border
    expect(elementJson).toContain('10px 10px 0 #1F2A44') // offset shadow
    expect(elementJson).toContain('BACKPROP LAB') // corner stamped wordmark
    expect(elementJson).toContain('ADA LOVELACE') // mono display name

    const imgResponse = createPublicProfileImageResponse(profile) as Response & {
      ogOptions?: { width: number; height: number }
    }
    expect(OG_IMAGE_WIDTH).toBe(1200)
    expect(OG_IMAGE_HEIGHT).toBe(630)
    expect(imgResponse.status).toBe(200)
    expect(imgResponse.headers.get('content-type')).toContain('image/png')
    expect(imgResponse.ogOptions).toEqual({ width: 1200, height: 630 })
  })
})

describe('Settings form, PublicProfileView, and ShareProfileControls UI', () => {
  it('renders settings form, saves changes via PATCH /api/profile, and unlocks Share controls', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        profile: {
          display_name: 'Ada Lovelace',
          public_slug: 'ada-lovelace',
          is_public: true,
          timezone: 'Asia/Kolkata',
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <ProfileSettingsForm
        initialProfile={{
          display_name: 'Engineer',
          public_slug: 'engineer-1',
          is_public: false,
          timezone: 'Asia/Kolkata',
        }}
        masteredCount={2}
        totalFormulas={2}
        currentStreak={5}
      />
    )

    fireEvent.change(screen.getByLabelText(/DISPLAY NAME/i), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText(/PUBLIC SLUG/i), { target: { value: 'ada-lovelace' } })
    fireEvent.click(screen.getByRole('switch', { name: /Enable public profile/i }))
    fireEvent.click(screen.getByRole('button', { name: /SAVE SETTINGS/i }))

    await waitFor(() => {
      expect(screen.getByTestId('settings-saved')).toBeTruthy()
    })
    expect(screen.getByTestId('share-profile-controls')).toBeTruthy()
    expect(screen.getByText(/VIEW PUBLIC PAGE \/U\/ada-lovelace/i)).toBeTruthy()
  })

  it('copies profile link and shows prefilled share post text', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(<ShareProfileControls slug="ada" mastered={14} total={73} currentStreak={9} />)

    fireEvent.click(screen.getByTestId('copy-profile-link-btn'))
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/u/ada'))
    })

    fireEvent.click(screen.getByTestId('share-profile-toggle'))
    const textarea = screen.getByTestId('prefilled-post-text') as HTMLTextAreaElement
    expect(textarea.value).toContain('14/73')
    expect(textarea.value).toContain('9-day streak')

    fireEvent.click(screen.getByTestId('copy-post-text-btn'))
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(textarea.value)
    })
  })

  it('renders PublicProfileView with mastered count, 20 section ProgressBlocks, streak, and badges', () => {
    const sections = buildSectionProgressSummaries(SECTIONS_INDEX, FORMULAS_INDEX, [
      { formula_id: 'cross-entropy', status: 'mastered' },
    ])
    render(
      <PublicProfileView
        profile={{
          slug: 'ada-lovelace',
          displayName: 'Ada Lovelace',
          mastery: { mastered: 1, practiced: 0, read: 0, unseen: 1, total: 2 },
          sections,
          topSections: selectTopSectionProgressBlocks(sections, 3),
          streak: { current: 5, longest: 10 },
          earnedBadges: [
            {
              id: 'first-mastery',
              name: 'FIRST BLOOD',
              description: 'Passed first check.',
              awardedAt: '2026-11-29T10:00:00Z',
            },
          ],
        }}
      />
    )

    expect(screen.getByTestId('public-display-name').textContent).toContain('Ada Lovelace')
    expect(screen.getByTestId('public-mastered-count').textContent).toBe('1 / 2')
    expect(screen.getByTestId('public-streak-stamp').textContent).toContain('5DAYS')
    expect(screen.getAllByTestId('public-section-card')).toHaveLength(20)
    expect(screen.getByTestId('public-badge-sticker').textContent).toContain('FIRST BLOOD')
  })
})
