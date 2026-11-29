import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'
import {
  exportAdminCsv,
  mergeFormulaAnalytics,
  mergeSectionDropoff,
  NEEDS_EXPLANATION_FLAG,
  needsBetterExplanation,
  parseAdminDateRange,
  summarizeAdminKpis,
  type AdminAnalyticsSnapshot,
} from '@/lib/admin-analytics'
import { SECTIONS_INDEX } from '@/lib/generated'
import { requireAdminEmailAccess } from '@/lib/server/auth'
import {
  handleAdminAnalyticsRequest,
  loadAdminAnalytics,
} from '@/lib/server/admin-analytics-service'
import { AdminAccessDenied, AdminAnalyticsDashboard } from '@/components/admin'

vi.mock('server-only', () => ({}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'owner@backproplab.dev',
    is_anonymous: false,
    aud: 'authenticated',
    created_at: '2026-11-01T00:00:00Z',
    app_metadata: {},
    user_metadata: {},
    ...overrides,
  } as User
}

function makeRpcAdminClient(overrides: Partial<Record<string, unknown[]>> = {}) {
  const rpcMock = vi.fn(async (fnName: string) => {
    switch (fnName) {
      case 'admin_get_active_users':
        return {
          data: overrides.admin_get_active_users ?? [
            { activity_date: '2026-11-27', dau: 12, wau: 30 },
            { activity_date: '2026-11-28', dau: 18, wau: 36 },
          ],
          error: null,
        }
      case 'admin_get_new_users_per_day':
        return {
          data: overrides.admin_get_new_users_per_day ?? [
            { signup_date: '2026-11-27', new_users: 5 },
            { signup_date: '2026-11-28', new_users: 8 },
          ],
          error: null,
        }
      case 'admin_get_signup_mastery_conversion':
        return {
          data: overrides.admin_get_signup_mastery_conversion ?? [
            {
              signup_date: '2026-11-27',
              signups: 5,
              converted_within_7d: 2,
              conversion_rate: 0.4,
              avg_hours_to_mastery: 14.5,
            },
            {
              signup_date: '2026-11-28',
              signups: 8,
              converted_within_7d: 4,
              conversion_rate: 0.5,
              avg_hours_to_mastery: 11.0,
            },
          ],
          error: null,
        }
      case 'admin_get_formula_stats':
        return {
          data: overrides.admin_get_formula_stats ?? [
            {
              formula_id: 'cross-entropy',
              exposed_users: 50,
              read_users: 40,
              quiz_attempt_users: 30,
              quiz_attempts: 25,
              quiz_passes: 9,
              read_rate: 0.8,
              quiz_attempt_rate: 0.6,
              pass_rate: 0.36,
              needs_better_explanation: true,
            },
            {
              formula_id: 'scaled-dot-product-attention',
              exposed_users: 40,
              read_users: 35,
              quiz_attempt_users: 24,
              quiz_attempts: 20,
              quiz_passes: 8,
              read_rate: 0.875,
              quiz_attempt_rate: 0.6,
              pass_rate: 0.4,
              needs_better_explanation: false,
            },
          ],
          error: null,
        }
      case 'admin_get_section_dropoff':
        return {
          data: overrides.admin_get_section_dropoff ?? [
            {
              section_id: 'probability-and-entropy',
              users_read_one_plus: 40,
              users_mastered_five_plus: 10,
              dropoff_count: 30,
              dropoff_rate: 0.75,
              five_mastery_rate: 0.25,
            },
          ],
          error: null,
        }
      case 'admin_get_day7_retention':
        return {
          data: overrides.admin_get_day7_retention ?? [
            {
              cohort_date: '2026-11-20',
              cohort_size: 10,
              retained_day7: 4,
              retention_rate: 0.4,
              is_mature: true,
            },
            {
              cohort_date: '2026-11-28',
              cohort_size: 8,
              retained_day7: 0,
              retention_rate: 0,
              is_mature: false,
            },
          ],
          error: null,
        }
      default:
        return { data: [], error: null }
    }
  })

  return { rpc: rpcMock } as unknown as ReturnType<
    typeof import('@/lib/server/supabaseAdmin').createSupabaseAdminClient
  >
}

function makeSampleSnapshot(): AdminAnalyticsSnapshot {
  const formulaStats = mergeFormulaAnalytics([
    {
      formula_id: 'cross-entropy',
      exposed_users: 50,
      read_users: 40,
      quiz_attempt_users: 30,
      quiz_attempts: 25,
      quiz_passes: 9,
      read_rate: 0.8,
      quiz_attempt_rate: 0.6,
      pass_rate: 0.36,
      needs_better_explanation: true,
    },
    {
      formula_id: 'scaled-dot-product-attention',
      exposed_users: 40,
      read_users: 35,
      quiz_attempt_users: 24,
      quiz_attempts: 20,
      quiz_passes: 8,
      read_rate: 0.875,
      quiz_attempt_rate: 0.6,
      pass_rate: 0.4,
      needs_better_explanation: false,
    },
  ])

  const activeUsers = [
    { date: '2026-11-27', dau: 12, wau: 30 },
    { date: '2026-11-28', dau: 18, wau: 36 },
  ]
  const newUsersPerDay = [
    { date: '2026-11-27', newUsers: 5 },
    { date: '2026-11-28', newUsers: 8 },
  ]
  const conversionByDay = [
    {
      date: '2026-11-27',
      signups: 5,
      convertedWithin7d: 2,
      conversionRate: 0.4,
      conversionRatePct: 40,
      avgHoursToMastery: 14.5,
    },
    {
      date: '2026-11-28',
      signups: 8,
      convertedWithin7d: 4,
      conversionRate: 0.5,
      conversionRatePct: 50,
      avgHoursToMastery: 11.0,
    },
  ]
  const sectionDropoff = mergeSectionDropoff([
    {
      section_id: 'probability-and-entropy',
      users_read_one_plus: 40,
      users_mastered_five_plus: 10,
      dropoff_count: 30,
      dropoff_rate: 0.75,
      five_mastery_rate: 0.25,
    },
  ])
  const day7Retention = [
    {
      cohortDate: '2026-11-20',
      cohortSize: 10,
      retainedDay7: 4,
      retentionRate: 0.4,
      retentionRatePct: 40,
      isMature: true,
    },
    {
      cohortDate: '2026-11-28',
      cohortSize: 8,
      retainedDay7: 0,
      retentionRate: 0,
      retentionRatePct: 0,
      isMature: false,
    },
  ]

  return {
    adminEmail: 'owner@backproplab.dev',
    generatedAt: '2026-11-29T00:00:00.000Z',
    range: {
      from: '2026-11-01',
      to: '2026-11-29',
      fromIso: '2026-11-01T00:00:00.000Z',
      toIso: '2026-11-29T23:59:59.999Z',
      preset: '30d',
    },
    summary: summarizeAdminKpis({
      activeUsers,
      newUsersPerDay,
      conversionByDay,
      formulaStats,
      day7Retention,
    }),
    activeUsers,
    newUsersPerDay,
    conversionByDay,
    formulaStats,
    flaggedFormulas: formulaStats.filter((f) => f.needsBetterExplanation),
    sectionDropoff,
    day7Retention,
  }
}

describe('Admin access control (ADMIN_EMAILS checked server-side)', () => {
  it('rejects unauthenticated, anonymous, non-allowlisted, and empty ADMIN_EMAILS sessions', async () => {
    const unauth = await requireAdminEmailAccess(async () => null, 'owner@backproplab.dev')
    expect(unauth).toEqual({
      authorized: false,
      status: 401,
      reason: 'unauthenticated',
      email: null,
    })

    const anonWithEmail = await requireAdminEmailAccess(
      async () => makeUser({ is_anonymous: true, email: 'owner@backproplab.dev' }),
      'owner@backproplab.dev'
    )
    expect(anonWithEmail.authorized).toBe(false)
    if (!anonWithEmail.authorized) expect(anonWithEmail.status).toBe(403)

    const nonAdmin = await requireAdminEmailAccess(
      async () => makeUser({ email: 'learner@example.com' }),
      'owner@backproplab.dev, alice@example.com'
    )
    expect(nonAdmin).toEqual({
      authorized: false,
      status: 403,
      reason: 'forbidden',
      email: 'learner@example.com',
    })

    const unsetEnv = await requireAdminEmailAccess(
      async () => makeUser({ email: 'owner@backproplab.dev' }),
      ''
    )
    expect(unsetEnv.authorized).toBe(false)

    const allowed = await requireAdminEmailAccess(
      async () => makeUser({ email: '  OWNER@BackpropLab.dev ' }),
      'alice@example.com, owner@backproplab.dev'
    )
    expect(allowed.authorized).toBe(true)
  })

  it('aborts analytics DB queries before calling getAdminClient when unauthorized', async () => {
    const getAdminClient = vi.fn(() => makeRpcAdminClient())

    const res401 = await loadAdminAnalytics(
      {},
      {
        resolveUser: async () => null,
        getAdminClient,
        adminEmailsRaw: 'owner@backproplab.dev',
      }
    )
    expect(res401.ok).toBe(false)
    expect(res401.status).toBe(401)
    expect(getAdminClient).not.toHaveBeenCalled()

    const res403 = await loadAdminAnalytics(
      {},
      {
        resolveUser: async () => makeUser({ email: 'intruder@example.com' }),
        getAdminClient,
        adminEmailsRaw: 'owner@backproplab.dev',
      }
    )
    expect(res403.ok).toBe(false)
    expect(res403.status).toBe(403)
    expect(getAdminClient).not.toHaveBeenCalled()

    const httpRes403 = await handleAdminAnalyticsRequest(new URLSearchParams('preset=7d'), {
      resolveUser: async () => makeUser({ email: 'intruder@example.com' }),
      getAdminClient,
      adminEmailsRaw: 'owner@backproplab.dev',
    })
    expect(httpRes403.status).toBe(403)
  })
})

describe('Flagging rules, date ranges, section drop-off, KPIs & CSV export', () => {
  it('flags NEEDS A BETTER EXPLANATION strictly when passRate < 0.40 AND attempts >= 20', () => {
    expect(needsBetterExplanation(19, 0.0, 0)).toBe(false)
    expect(needsBetterExplanation(20, 0.4, 8)).toBe(false)
    expect(needsBetterExplanation(20, 0.35, 7)).toBe(true)
    expect(needsBetterExplanation(25, 0.4, 10)).toBe(false)
    expect(needsBetterExplanation(25, 0.36, 9)).toBe(true)
    expect(needsBetterExplanation(0, null, 0)).toBe(false)
  })

  it('validates preset and custom date ranges cleanly', () => {
    const now = new Date('2026-11-29T10:00:00.000Z')

    const p7 = parseAdminDateRange({ preset: '7d' }, now)
    expect(p7.ok).toBe(true)
    if (p7.ok) {
      expect(p7.range.from).toBe('2026-11-23')
      expect(p7.range.to).toBe('2026-11-29')
    }

    const badOrder = parseAdminDateRange({ from: '2026-11-20', to: '2026-11-10' }, now)
    expect(badOrder.ok).toBe(false)

    const badCalendar = parseAdminDateRange({ from: '2026-02-30', to: '2026-03-05' }, now)
    expect(badCalendar.ok).toBe(false)
  })

  it('merges section drop-off across all 20 sections and summarizes mature Day-7 retention', () => {
    const snapshot = makeSampleSnapshot()
    expect(snapshot.sectionDropoff).toHaveLength(SECTIONS_INDEX.length)

    const probSection = snapshot.sectionDropoff.find(
      (s) => s.sectionId === 'probability-and-entropy'
    )
    expect(probSection?.usersReadOnePlus).toBe(40)
    expect(probSection?.usersMasteredFivePlus).toBe(10)
    expect(probSection?.dropoffCount).toBe(30)
    expect(probSection?.dropoffRatePct).toBe(75)

    // Summary ignores immature 2026-11-28 cohort when reporting mature Day-7 retention
    expect(snapshot.summary.matureCohortsCount).toBe(1)
    expect(snapshot.summary.matureCohortUsers).toBe(10)
    expect(snapshot.summary.matureRetainedDay7).toBe(4)
    expect(snapshot.summary.matureDay7RetentionRate).toBeCloseTo(0.4)
    expect(snapshot.summary.flaggedFormulasCount).toBe(1)
    expect(snapshot.summary.totalNewUsers).toBe(13)
    expect(snapshot.summary.convertedWithin7d).toBe(6)
    expect(snapshot.summary.totalSignupsInRange).toBe(13)
  })

  it('loads all 6 RPCs for allowlisted admin and supports CSV download responses', async () => {
    const client = makeRpcAdminClient()
    const loaded = await loadAdminAnalytics(
      { from: '2026-11-20', to: '2026-11-29' },
      {
        resolveUser: async () => makeUser({ email: 'owner@backproplab.dev' }),
        getAdminClient: () => client,
        adminEmailsRaw: 'owner@backproplab.dev',
        now: () => new Date('2026-11-29T12:00:00.000Z'),
      }
    )

    expect(loaded.ok).toBe(true)
    if (loaded.ok) {
      expect(loaded.snapshot.flaggedFormulas.map((f) => f.formulaId)).toEqual(['cross-entropy'])
      const csvFull = exportAdminCsv(loaded.snapshot, 'full')
      expect(csvFull.filename).toBe('backprop-admin-full-2026-11-20_to_2026-11-29.csv')
      expect(csvFull.content).toContain('# ACTIVE USERS (DAU & ROLLING 7D WAU)')
      expect(csvFull.content).toContain(NEEDS_EXPLANATION_FLAG)

      const csvSafeSnapshot: AdminAnalyticsSnapshot = {
        ...loaded.snapshot,
        formulaStats: [
          {
            ...loaded.snapshot.formulaStats[0]!,
            title: '=HYPERLINK("http://evil")',
          },
        ],
      }
      const csvFormulas = exportAdminCsv(csvSafeSnapshot, 'formulas')
      expect(csvFormulas.content).toContain(`"'=HYPERLINK(""http://evil"")"`)
    }

    const csvResponse = await handleAdminAnalyticsRequest(
      new URLSearchParams('from=2026-11-20&to=2026-11-29&format=csv&dataset=formulas'),
      {
        resolveUser: async () => makeUser({ email: 'owner@backproplab.dev' }),
        getAdminClient: () => client,
        adminEmailsRaw: 'owner@backproplab.dev',
      }
    )
    expect(csvResponse.status).toBe(200)
    expect(csvResponse.headers.get('content-type')).toContain('text/csv')
    expect(csvResponse.headers.get('content-disposition')).toContain(
      'backprop-admin-formulas-2026-11-20_to_2026-11-29.csv'
    )
    const bodyText = await csvResponse.text()
    expect(bodyText).toContain('cross-entropy')
    expect(bodyText).toContain(NEEDS_EXPLANATION_FLAG)
  })
})

describe('Admin UI rendering (Recharts, flagging, date filter, CSV & access denied)', () => {
  it('renders /admin denied gate cleanly without metrics', () => {
    render(<AdminAccessDenied status={403} reason="forbidden" />)
    const denied = screen.getByTestId('admin-access-denied')
    expect(denied.textContent).toContain('HTTP 403')
    expect(denied.textContent).toContain('FORBIDDEN')
    expect(denied.textContent).toContain('ADMIN_EMAILS')
  })

  it('renders Recharts charts, NEEDS A BETTER EXPLANATION flags, date range filter & CSV export', async () => {
    const initial = makeSampleSnapshot()
    const updated7d: AdminAnalyticsSnapshot = {
      ...initial,
      range: {
        from: '2026-11-23',
        to: '2026-11-29',
        fromIso: '2026-11-23T00:00:00.000Z',
        toIso: '2026-11-29T23:59:59.999Z',
        preset: '7d',
      },
    }

    const fetchSpy = vi.fn(async () => new Response(JSON.stringify(updated7d), { status: 200 }))
    vi.stubGlobal('fetch', fetchSpy)

    const createObjectUrlSpy = vi.fn(() => 'blob:admin-csv')
    const revokeObjectUrlSpy = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlSpy, configurable: true })
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlSpy, configurable: true })

    render(<AdminAnalyticsDashboard initialSnapshot={initial} />)

    expect(screen.getByTestId('admin-verified-email').textContent).toContain(
      'owner@backproplab.dev'
    )
    expect(screen.getByTestId('needs-explanation-alerts').textContent).toContain(
      NEEDS_EXPLANATION_FLAG
    )
    expect(screen.getByTestId('flagged-formula-cross-entropy').textContent).toContain(
      '9 / 25 PASSED'
    )
    expect(screen.queryByTestId('flagged-formula-scaled-dot-product-attention')).toBeNull()

    expect(screen.getByTestId('chart-active-users')).toBeTruthy()
    expect(screen.getByTestId('chart-new-users')).toBeTruthy()
    expect(screen.getByTestId('chart-signup-conversion')).toBeTruthy()
    expect(screen.getByTestId('chart-formula-rates')).toBeTruthy()
    expect(screen.getByTestId('chart-section-dropoff')).toBeTruthy()
    expect(screen.getByTestId('chart-day7-retention')).toBeTruthy()

    // Trigger CSV export
    fireEvent.click(screen.getByTestId('export-full-csv-button'))
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:admin-csv')

    // Trigger preset filter fetch
    fireEvent.click(screen.getByRole('button', { name: '7D' }))
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/admin/analytics?preset=7d', {
        method: 'GET',
        cache: 'no-store',
      })
    })
  })
})
