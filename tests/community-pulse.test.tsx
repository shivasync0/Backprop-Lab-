import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { CommunityPulse } from '@/components/layout/CommunityPulse'
import {
  COMMUNITY_PULSE_MIN_LEARNERS,
  formatCompactCount,
  shouldShowCompactCount,
} from '@/lib/community-pulse'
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

describe('Community Pulse formatting & threshold helpers', () => {
  it('enforces COMMUNITY_PULSE_MIN_LEARNERS = 25 threshold', () => {
    expect(COMMUNITY_PULSE_MIN_LEARNERS).toBe(25)
    expect(shouldShowCompactCount(0)).toBe(false)
    expect(shouldShowCompactCount(24)).toBe(false)
    expect(shouldShowCompactCount(25)).toBe(true)
    expect(shouldShowCompactCount(128)).toBe(true)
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

describe('CommunityPulse component', () => {
  it('hides completely when available is false', () => {
    const { container } = render(<CommunityPulse initialData={{ available: false }} />)
    expect(container.firstChild).toBeNull()
  })

  it('shows dot and early-learner label below threshold, and returns focus on Escape', () => {
    render(
      <CommunityPulse
        initialData={{
          available: true,
          learners_total: 12,
          learners_7d: 5,
          formulas_mastered_total: 19,
          sessions_today: 3,
        }}
      />
    )

    const btn = screen.getByTestId('community-pulse-button')
    expect(btn.getAttribute('aria-label')).toContain('12 learners')
    expect(screen.getByTestId('community-pulse-dot')).toBeTruthy()
    expect(screen.queryByTestId('community-pulse-count')).toBeNull()

    fireEvent.click(btn)
    expect(screen.getByTestId('community-pulse-popover')).toBeTruthy()
    expect(screen.getByTestId('community-pulse-early-label').textContent).toBe(
      'BE ONE OF THE FIRST LEARNERS'
    )

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('community-pulse-popover')).toBeNull()
    expect(document.activeElement).toBe(btn)
  })

  it('shows compact count and 3 real numbers + privacy link above threshold', () => {
    render(
      <CommunityPulse
        initialData={{
          available: true,
          learners_total: 1280,
          learners_7d: 340,
          formulas_mastered_total: 2150,
          sessions_today: 75,
        }}
      />
    )

    expect(screen.getByTestId('community-pulse-count').textContent).toBe('1.2k')
    fireEvent.click(screen.getByTestId('community-pulse-button'))

    const popover = screen.getByTestId('community-pulse-popover')
    expect(popover.textContent).toContain('1,280')
    expect(popover.textContent).toContain('340')
    expect(popover.textContent).toContain('2,150')
    expect(popover.textContent).toContain('Counts are anonymous and updated every few minutes.')
    expect(screen.getByRole('link', { name: /privacy/i }).getAttribute('href')).toBe('/privacy')
  })
})

describe('GET /api/community-stats', () => {
  it('returns aggregate integer counts with 5-minute s-maxage cache header', async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          learners_total: 128,
          learners_7d: 42,
          formulas_mastered_total: 310,
          sessions_today: 17,
        },
      ],
      error: null,
    })
    mockCreateSupabaseServerClient.mockReturnValue({ rpc: mockRpc })

    const { GET } = await import('@/app/api/community-stats/route')
    const req = new NextRequest('http://localhost:3000/api/community-stats', {
      headers: { 'x-forwarded-for': '203.0.113.10' },
    })
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('s-maxage=300, stale-while-revalidate=600')
    expect(json).toEqual({
      available: true,
      learners_total: 128,
      learners_7d: 42,
      formulas_mastered_total: 310,
      sessions_today: 17,
    })
  })

  it('returns { available: false } with 200 when RPC errors or Supabase is unconfigured', async () => {
    mockCreateSupabaseServerClient.mockReturnValue(null)
    const { GET } = await import('@/app/api/community-stats/route')
    const req = new NextRequest('http://localhost:3000/api/community-stats', {
      headers: { 'x-forwarded-for': '203.0.113.11' },
    })
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ available: false })
  })

  it('rate limits excessive requests from the same IP with 429', async () => {
    mockCreateSupabaseServerClient.mockReturnValue(null)
    const { GET } = await import('@/app/api/community-stats/route')

    let lastStatus = 200
    for (let i = 0; i < 61; i++) {
      const req = new NextRequest('http://localhost:3000/api/community-stats', {
        headers: { 'x-forwarded-for': '203.0.113.99' },
      })
      const res = await GET(req)
      lastStatus = res.status
    }

    expect(lastStatus).toBe(429)
  })
})
