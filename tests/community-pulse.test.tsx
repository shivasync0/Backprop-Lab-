import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { CommunityPulse } from '@/components/layout/CommunityPulse'
import {
  COMMUNITY_PULSE_MIN_LEARNERS,
  EYE_MIN_ACTIVE_NOW,
  EYE_MIN_LEARNERS_TODAY,
  formatCompactCount,
  selectEyeHeaderMetric,
  shouldShowCompactCount,
} from '@/lib/community-pulse'
import {
  handlePresenceHeartbeat,
  handlePresenceOptOut,
} from '@/lib/server/presence-service'
import { resetRateLimitsForTest } from '@/lib/server/rate-limit'

const mockRpc = vi.fn()
const mockCreateSupabaseServerClient = vi.fn()

vi.mock('@/lib/server/supabaseServer', () => ({
  createSupabaseServerClient: () => mockCreateSupabaseServerClient(),
}))

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  resetRateLimitsForTest()
  mockRpc.mockReset()
  mockCreateSupabaseServerClient.mockReset()
})

describe('Community Pulse & Learning Eye formatting + thresholds', () => {
  it('enforces EYE_MIN_ACTIVE_NOW = 3 and EYE_MIN_LEARNERS_TODAY = 5', () => {
    expect(COMMUNITY_PULSE_MIN_LEARNERS).toBe(25)
    expect(EYE_MIN_ACTIVE_NOW).toBe(3)
    expect(EYE_MIN_LEARNERS_TODAY).toBe(5)
    expect(shouldShowCompactCount(24)).toBe(false)
    expect(shouldShowCompactCount(25)).toBe(true)

    expect(
      selectEyeHeaderMetric({
        available: true,
        active_now: 3,
        visitors_today: 10,
        learners_today: 8,
        mastered_24h: 4,
        learners_by_hour: Array(24).fill(0),
      })
    ).toEqual({ kind: 'active_now', value: 3, showLiveDot: true, belowThreshold: false })

    expect(
      selectEyeHeaderMetric({
        available: true,
        active_now: 2,
        visitors_today: 10,
        learners_today: 5,
        mastered_24h: 1,
        learners_by_hour: Array(24).fill(0),
      })
    ).toEqual({ kind: 'learners_today', value: 5, showLiveDot: false, belowThreshold: false })

    expect(
      selectEyeHeaderMetric({
        available: true,
        active_now: 2,
        visitors_today: 4,
        learners_today: 4,
        mastered_24h: 0,
        learners_by_hour: Array(24).fill(0),
      })
    ).toEqual({ kind: 'none', value: null, showLiveDot: false, belowThreshold: true })
  })

  it('formats 999, 1.2k, and 15k without rounding up or padding', () => {
    expect(formatCompactCount(0)).toBe('0')
    expect(formatCompactCount(128)).toBe('128')
    expect(formatCompactCount(999)).toBe('999')
    expect(formatCompactCount(1000)).toBe('1k')
    expect(formatCompactCount(1200)).toBe('1.2k')
    expect(formatCompactCount(1299)).toBe('1.2k')
    expect(formatCompactCount(15000)).toBe('15k')
    expect(formatCompactCount(15999)).toBe('15k')
  })
})

describe('Learning Eye (CommunityPulse) component', () => {
  it('hides completely when available is false', () => {
    const { container } = render(<CommunityPulse initialData={{ available: false }} />)
    expect(container.firstChild).toBeNull()
  })

  it('hides count and live dot below threshold, shows continue link, and returns focus on Escape', () => {
    render(
      <CommunityPulse
        initialData={{
          available: true,
          active_now: 1,
          visitors_today: 4,
          learners_today: 2,
          mastered_24h: 0,
          learners_by_hour: Array(24).fill(0),
        }}
      />
    )

    const btn = screen.getByTestId('community-pulse-button')
    expect(screen.queryByTestId('community-pulse-count')).toBeNull()
    expect(screen.queryByTestId('community-pulse-live-dot')).toBeNull()

    fireEvent.click(btn)
    const popover = screen.getByTestId('community-pulse-popover')
    expect(popover).toBeTruthy()
    expect(screen.getByTestId('community-pulse-early-state').textContent).toContain(
      'Be one of the first learners today'
    )
    expect(
      screen.getByRole('link', { name: /Continue where you left off/i }).getAttribute('href')
    ).toBe('/dashboard#continue-slab')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('community-pulse-popover')).toBeNull()
    expect(document.activeElement).toBe(btn)
  })

  it('shows active_now count, live dot, 4 rows, 24h chart, opt-out toggle, and privacy link', () => {
    const hours = Array.from({ length: 24 }, (_, i) => (i === 23 ? 5 : 1))
    render(
      <CommunityPulse
        initialData={{
          available: true,
          active_now: 12,
          visitors_today: 48,
          learners_today: 25,
          mastered_24h: 9,
          learners_by_hour: hours,
        }}
      />
    )

    expect(screen.getByTestId('community-pulse-count').textContent).toBe('12')
    expect(screen.getByTestId('community-pulse-live-dot')).toBeTruthy()

    fireEvent.click(screen.getByTestId('community-pulse-button'))
    const popover = screen.getByTestId('community-pulse-popover')
    expect(popover.textContent).toContain("WHO'S LEARNING")
    expect(popover.textContent).toContain('12')
    expect(popover.textContent).toContain('48')
    expect(popover.textContent).toContain('25')
    expect(popover.textContent).toContain('9')
    expect(popover.textContent).toContain('Anonymous counts, refreshed about every minute.')
    expect(screen.getByTestId('community-live-hourly-chart')).toBeTruthy()
    expect(screen.getByTestId('community-live-opt-out')).toBeTruthy()
    expect(screen.getByRole('link', { name: /privacy/i }).getAttribute('href')).toBe('/privacy')
  })
})

describe('GET /api/community-live & /api/community-stats', () => {
  it('returns community-live payload with s-maxage=30 cache header', async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          active_now: 7,
          visitors_today: 20,
          learners_today: 11,
          mastered_24h: 3,
          learners_by_hour: Array(24).fill(1),
        },
      ],
      error: null,
    })
    mockCreateSupabaseServerClient.mockReturnValue({ rpc: mockRpc })

    const { GET } = await import('@/app/api/community-live/route')
    const req = new NextRequest('http://localhost:3000/api/community-live', {
      headers: { 'x-forwarded-for': '203.0.113.50' },
    })
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('s-maxage=30, stale-while-revalidate=60')
    expect(json.available).toBe(true)
    expect(json.active_now).toBe(7)
    expect(json.learners_by_hour).toHaveLength(24)
  })

  it('returns { available: false } with 200 when Supabase is unconfigured', async () => {
    mockCreateSupabaseServerClient.mockReturnValue(null)
    const { GET } = await import('@/app/api/community-live/route')
    const req = new NextRequest('http://localhost:3000/api/community-live', {
      headers: { 'x-forwarded-for': '203.0.113.51' },
    })
    const res = await GET(req)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ available: false })
  })
})

describe('Presence heartbeat rate limit & opt-out', () => {
  it('enforces max 3 heartbeats per minute per user and skips opted-out users', async () => {
    const upserts: Array<Record<string, unknown>> = []
    const deletes: string[] = []

    const makeAdmin = (countMeInLive: boolean) =>
      ({
        from: (table: string) => {
          if (table === 'profiles') {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { count_me_in_live: countMeInLive },
                    error: null,
                  }),
                }),
              }),
              update: () => ({
                eq: async () => ({ error: null }),
              }),
            }
          }
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
            upsert: async (row: Record<string, unknown>) => {
              upserts.push(row)
              return { error: null }
            },
            delete: () => ({
              eq: async (_col: string, val: string) => {
                deletes.push(val)
                return { error: null }
              },
              lt: async () => ({ error: null }),
            }),
          }
        },
      }) as never

    // Opted-out user skips upsert
    const optOutRes = await handlePresenceHeartbeat({
      resolveUser: async () => ({ id: 'u-opted-out' }) as never,
      getAdminClient: () => makeAdmin(false),
    })
    expect(optOutRes.status).toBe(200)
    expect(await optOutRes.json()).toEqual({ ok: true, optedOut: true })
    expect(upserts).toHaveLength(0)

    // Active user: 3 allowed, 4th returns 429
    for (let i = 0; i < 3; i++) {
      const okRes = await handlePresenceHeartbeat({
        resolveUser: async () => ({ id: 'u-active' }) as never,
        getAdminClient: () => makeAdmin(true),
        random: () => 0.5,
      })
      expect(okRes.status).toBe(200)
    }
    expect(upserts).toHaveLength(3)

    const fourthRes = await handlePresenceHeartbeat({
      resolveUser: async () => ({ id: 'u-active' }) as never,
      getAdminClient: () => makeAdmin(true),
    })
    expect(fourthRes.status).toBe(429)

    // Opt-out deletes presence row immediately
    const toggleRes = await handlePresenceOptOut(
      { countMeInLive: false },
      {
        resolveUser: async () => ({ id: 'u-active' }) as never,
        getAdminClient: () => makeAdmin(true),
      }
    )
    expect(toggleRes.status).toBe(200)
    expect(deletes).toContain('u-active')
  })
})
