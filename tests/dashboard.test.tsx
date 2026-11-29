import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { FormulaIndexEntry } from '@/lib/content-validator'
import {
  HEATMAP_TOTAL_DAYS,
  buildActivityHeatmap,
  buildSectionProgressSummaries,
  computeOverallMastery,
  formatDateInTimezone,
  getHeatmapLevel,
  selectContinueFormula,
  selectNextBestFormula,
  type DashboardProgressRow,
} from '@/lib/dashboard'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import { DashboardControlPanel, DashboardSkeleton } from '@/components/dashboard'
import type { Database } from '@/types'

vi.mock('server-only', () => ({}))

import { buildEmptyDashboardData, getDashboardDataForUser } from '@/lib/server/dashboard-service'

afterEach(() => {
  cleanup()
})

function makeFormula(
  id: string,
  sectionNumber: number,
  order: number,
  prerequisites: string[] = []
): FormulaIndexEntry {
  const section = SECTIONS_INDEX.find((s) => s.number === sectionNumber) ?? SECTIONS_INDEX[0]!
  return {
    id,
    title: id.toUpperCase(),
    section: section.id,
    order,
    prerequisites,
    difficulty: 1,
    estMinutes: 10,
    sources: [{ title: 'Paper', url: 'https://example.com' }],
    quiz: FORMULAS_INDEX[0]!.quiz,
    filePath: `content/formulas/${id}.mdx`,
    sectionNumber: section.number,
    sectionTitle: section.title,
  }
}

describe('Dashboard pure selection & 52-week timezone heatmap logic', () => {
  const f1 = makeFormula('f-one', 2, 1, [])
  const f2 = makeFormula('f-two', 2, 2, ['f-one'])
  const f3 = makeFormula('f-three', 6, 1, [])
  const f4 = makeFormula('f-four', 6, 2, ['f-two'])
  const formulas = [f4, f2, f3, f1]

  it('selectContinueFormula returns latest read/practiced formula, falling back to first unseen', () => {
    const empty = selectContinueFormula(formulas, [])
    expect(empty.mode).toBe('start')
    expect(empty.formula?.id).toBe('f-one')
    expect(empty.hasAnyProgress).toBe(false)

    const progressed: DashboardProgressRow[] = [
      {
        formula_id: 'f-one',
        status: 'read',
        first_read_at: '2026-11-28T10:00:00Z',
        practiced_at: null,
      },
      {
        formula_id: 'f-three',
        status: 'practiced',
        first_read_at: '2026-11-27T10:00:00Z',
        practiced_at: '2026-11-29T08:00:00Z', // later!
      },
    ]
    const resume = selectContinueFormula(formulas, progressed)
    expect(resume.mode).toBe('resume')
    expect(resume.formula?.id).toBe('f-three')
    expect(resume.status).toBe('practiced')
    expect(resume.hasAnyProgress).toBe(true)

    const allMastered = selectContinueFormula(
      [f1, f3],
      [
        { formula_id: 'f-one', status: 'mastered' },
        { formula_id: 'f-three', status: 'mastered' },
      ]
    )
    expect(allMastered.mode).toBe('all-mastered')
    expect(allMastered.formula).toBeNull()
  })

  it('selectNextBestFormula picks lowest-order unseen whose prerequisites are ALL mastered', () => {
    // Initially f1 and f3 have no prereqs; f1 has lower section/order
    expect(selectNextBestFormula(formulas, [])?.id).toBe('f-one')

    // If f1 is only read (NOT mastered), f2 is still locked -> picks f3
    expect(selectNextBestFormula(formulas, [{ formula_id: 'f-one', status: 'read' }])?.id).toBe(
      'f-three'
    )

    // Once f1 is mastered, f2 (sec 2 order 2) unlocks cleanly
    expect(selectNextBestFormula(formulas, [{ formula_id: 'f-one', status: 'mastered' }])?.id).toBe(
      'f-two'
    )

    // Once f1 and f3 are mastered, only f2 is unlocked (f4 still needs f2 mastered)
    expect(
      selectNextBestFormula(formulas, [
        { formula_id: 'f-one', status: 'mastered' },
        { formula_id: 'f-three', status: 'mastered' },
      ])?.id
    ).toBe('f-two')

    // When only unseen formula has unmet prereqs -> null
    expect(selectNextBestFormula([f2], [{ formula_id: 'f-one', status: 'practiced' }])).toBeNull()
  })

  it('builds 52-week (364-day) timezone-grouped heatmap with 4 discrete fill levels', () => {
    expect(getHeatmapLevel(0)).toBe(0)
    expect(getHeatmapLevel(1)).toBe(1)
    expect(getHeatmapLevel(2)).toBe(1)
    expect(getHeatmapLevel(3)).toBe(2)
    expect(getHeatmapLevel(5)).toBe(2)
    expect(getHeatmapLevel(6)).toBe(3)
    expect(getHeatmapLevel(19)).toBe(3)

    // 2026-11-28T20:00:00Z is already 2026-11-29 in Asia/Kolkata (+05:30),
    // but still 2026-11-28 in America/New_York (-05:00)
    const boundaryIso = '2026-11-28T20:00:00.000Z'
    expect(formatDateInTimezone(boundaryIso, 'Asia/Kolkata')).toBe('2026-11-29')
    expect(formatDateInTimezone(boundaryIso, 'America/New_York')).toBe('2026-11-28')

    const now = new Date('2026-11-29T12:00:00.000Z')
    const events = [
      { created_at: boundaryIso }, // Nov 29 in Kolkata -> 1
      { created_at: boundaryIso }, // Nov 29 in Kolkata -> 2
      { created_at: '2026-11-29T06:00:00.000Z' }, // Nov 29 in Kolkata -> 3 (level 2)
      ...Array.from({ length: 6 }, () => ({ created_at: '2026-11-20T10:00:00.000Z' })), // 6 events (level 3)
      { created_at: '2026-11-18T10:00:00.000Z' }, // 1 event (level 1)
    ]

    const kolkataMap = buildActivityHeatmap(events, 'Asia/Kolkata', now)
    expect(kolkataMap.cells).toHaveLength(HEATMAP_TOTAL_DAYS)
    expect(kolkataMap.endDate).toBe('2026-11-29')
    expect(kolkataMap.totalEvents).toBe(10)
    expect(kolkataMap.activeDays).toBe(3)

    const nov29Cell = kolkataMap.cells.find((c) => c.date === '2026-11-29')!
    const nov20Cell = kolkataMap.cells.find((c) => c.date === '2026-11-20')!
    const nov18Cell = kolkataMap.cells.find((c) => c.date === '2026-11-18')!
    const nov19Cell = kolkataMap.cells.find((c) => c.date === '2026-11-19')!

    expect(nov29Cell).toMatchObject({ count: 3, level: 2 })
    expect(nov20Cell).toMatchObject({ count: 6, level: 3 })
    expect(nov18Cell).toMatchObject({ count: 1, level: 1 })
    expect(nov19Cell).toMatchObject({ count: 0, level: 0 })

    // Invalid timezone falls back gracefully instead of throwing
    const fallbackMap = buildActivityHeatmap(events, 'Invalid/Timezone', now)
    expect(fallbackMap.timeZone).toBe('Asia/Kolkata')
  })

  it('builds 20 section summaries filling green/blue/yellow/empty accurately', () => {
    const progress: DashboardProgressRow[] = [
      { formula_id: 'cross-entropy', status: 'mastered' },
      { formula_id: 'scaled-dot-product-attention', status: 'practiced' },
    ]
    const sections = buildSectionProgressSummaries(SECTIONS_INDEX, FORMULAS_INDEX, progress)
    expect(sections).toHaveLength(20)

    const sec2 = sections.find((s) => s.section.id === 'probability-and-entropy')!
    const sec6 = sections.find((s) => s.section.id === 'attention-mechanisms')!
    expect(sec2.cells).toEqual(['mastered', 'empty'])
    expect(sec2.counts).toMatchObject({ total: 2, mastered: 1 })
    expect(sec6.cells).toEqual(['practiced'])
    expect(sec6.counts).toMatchObject({ total: 1, practiced: 1 })

    expect(computeOverallMastery(FORMULAS_INDEX, progress)).toMatchObject({
      mastered: 1,
      practiced: 1,
      read: 0,
      unseen: FORMULAS_INDEX.length - 2,
      total: FORMULAS_INDEX.length,
    })
  })
})

describe('Dashboard server data loader (getDashboardDataForUser)', () => {
  it('fetches profile, progress, events, streaks, and earned badges in parallel', async () => {
    const mockAdmin = {
      from: (table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: { display_name: 'Ada', timezone: 'UTC' },
                    error: null,
                  }),
              }),
            }),
          }
        }
        if (table === 'progress') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [
                    {
                      formula_id: 'cross-entropy',
                      status: 'mastered',
                      quiz_best: 3,
                      next_review_at: '2026-11-27T12:00:00.000Z',
                      review_interval_days: 1,
                      is_decayed: false,
                      review_count: 0,
                    },
                  ],
                  error: null,
                }),
            }),
          }
        }
        if (table === 'events') {
          return {
            select: () => ({
              eq: () => ({
                gte: () =>
                  Promise.resolve({
                    data: [{ created_at: '2026-11-29T10:00:00.000Z', type: 'quiz_submit' }],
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
                maybeSingle: () =>
                  Promise.resolve({
                    data: {
                      current: 5,
                      longest: 9,
                      last_active_date: '2026-11-29',
                      freezes_available: 1,
                    },
                    error: null,
                  }),
              }),
            }),
          }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({
              eq: () => ({
                order: () =>
                  Promise.resolve({
                    data: [{ badge_id: 'first-mastery', awarded_at: '2026-11-27T12:00:00.000Z' }],
                    error: null,
                  }),
              }),
            }),
          }
        }
        if (table === 'badges') {
          return {
            select: () =>
              Promise.resolve({
                data: [
                  {
                    id: 'first-mastery',
                    name: 'First Mastery',
                    description: 'Passed first mastery check.',
                  },
                ],
                error: null,
              }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient<Database>

    const data = await getDashboardDataForUser({
      getAuthenticatedUser: async () => ({ id: 'u1' }),
      getAdminClient: () => mockAdmin,
      now: () => new Date('2026-11-29T12:00:00.000Z'),
      rng: () => 0,
    })

    expect(data.authenticated).toBe(true)
    expect(data.timeZone).toBe('UTC')
    expect(data.mastery.mastered).toBe(1)
    expect(data.nextBestFormula?.id).toBe('softmax')
    expect(data.streak).toMatchObject({ current: 5, longest: 9 })
    expect(data.dueReviews).toHaveLength(1)
    expect(data.dueReviews[0]!.formulaId).toBe('cross-entropy')
    expect(data.earnedBadges).toEqual([
      {
        id: 'first-mastery',
        name: 'First Mastery',
        description: 'Passed first mastery check.',
        awardedAt: '2026-11-27T12:00:00.000Z',
      },
    ])
  })
})

describe('Dashboard UI control panel & skeleton loader', () => {
  it('renders blunt empty states, honest mastery line, legend, 20 ProgressBlocks, 52-week heatmap, and streak DAYS', () => {
    const emptyData = buildEmptyDashboardData(
      FORMULAS_INDEX,
      SECTIONS_INDEX,
      new Date('2026-11-29T12:00:00.000Z')
    )

    render(<DashboardControlPanel data={emptyData} />)

    expect(screen.getByTestId('dashboard-mastery-headline').textContent).toBe('0 / 3')
    expect(screen.getByTestId('honest-mastery-note').textContent).toContain(
      'Mastered requires passing the check'
    )
    expect(
      screen.getAllByText('NOTHING READ YET. START WITH ATTENTION.').length
    ).toBeGreaterThanOrEqual(1)
    expect(screen.getByTestId('continue-slab').className).toContain('bg-yellow')
    expect(screen.getByTestId('next-best-slab').className).toContain('bg-blue')
    expect(screen.getAllByTestId('section-progress-card')).toHaveLength(20)
    expect(screen.getByTestId('dashboard-legend')).toBeTruthy()
    expect(screen.getByTestId('heatmap-legend')).toBeTruthy()
    expect(screen.getAllByRole('gridcell')).toHaveLength(HEATMAP_TOTAL_DAYS)
    expect(screen.getByTestId('heatmap-empty-state')).toBeTruthy()
    expect(screen.getByTestId('streak-stamp').textContent).toContain('DAYS')
    expect(screen.getByTestId('badges-empty-state')).toBeTruthy()
  })

  it('renders populated badges as sticker shapes and renders hazard-stripe skeletons', () => {
    const populated = buildEmptyDashboardData(
      FORMULAS_INDEX,
      SECTIONS_INDEX,
      new Date('2026-11-29T12:00:00.000Z')
    )
    populated.mastery = { mastered: 1, practiced: 1, read: 0, unseen: 0, total: 2 }
    populated.streak = {
      current: 7,
      longest: 14,
      lastActiveDate: '2026-11-29',
      freezesAvailable: 1,
    }
    populated.earnedBadges = [
      {
        id: 'streak-7',
        name: '7-Day Circuit',
        description: 'Maintained a 7-day learning streak.',
        awardedAt: '2026-11-29T10:00:00.000Z',
      },
    ]

    render(<DashboardControlPanel data={populated} />)

    expect(screen.getByTestId('dashboard-mastery-headline').textContent).toBe('1 / 2')
    expect(screen.getByTestId('streak-days-value').textContent).toBe('7')
    expect(screen.getByTestId('earned-badge-sticker').textContent).toContain('7-Day Circuit')

    cleanup()
    render(<DashboardSkeleton />)
    expect(screen.getByTestId('dashboard-skeleton')).toBeTruthy()
    expect(screen.getAllByRole('status').length).toBeGreaterThanOrEqual(5)
  })
})
