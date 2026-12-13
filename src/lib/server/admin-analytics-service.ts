import 'server-only'

import type { SupabaseClient, User } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import {
  exportAdminCsv,
  mergeFormulaAnalytics,
  mergeSectionDropoff,
  normalizeActiveUsers,
  normalizeCohortRetention,
  normalizeConversionByDay,
  normalizeNewUsersPerDay,
  parseAdminDateRange,
  summarizeAdminKpis,
  type AdminAnalyticsSnapshot,
  type AdminCsvDataset,
  type AdminDateRange,
  type RawActiveUsersRpcRow,
  type RawConversionRpcRow,
  type RawFormulaStatsRpcRow,
  type RawNewUsersRpcRow,
  type RawRetentionRpcRow,
  type RawSectionDropoffRpcRow,
} from '@/lib/admin-analytics'
import type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import { requireAdminEmailAccess, type AdminEmailAccessResult } from '@/lib/server/auth'
import type { Database, Json } from '@/types'

export interface AdminAnalyticsDeps {
  resolveUser: () => Promise<User | null>
  getAdminClient: () => SupabaseClient<Database>
  adminEmailsRaw?: string
  formulas?: readonly FormulaIndexEntry[]
  sections?: readonly SectionIndexEntry[]
  now?: () => Date
}

export type LoadAdminAnalyticsResult =
  | {
      ok: true
      status: 200
      snapshot: AdminAnalyticsSnapshot
    }
  | {
      ok: false
      status: 400 | 401 | 403 | 500
      reason: 'invalid_range' | 'unauthenticated' | 'forbidden' | 'query_error'
      error: string
      email: string | null
    }

/**
 * Checks ADMIN_EMAILS access server-side FIRST, then fetches all 6 analytics datasets
 * via privileged Supabase RPC functions filtered by the validated date range.
 */
export async function loadAdminAnalytics(
  query: {
    from?: string | null
    to?: string | null
    preset?: string | null
  },
  deps: AdminAnalyticsDeps
): Promise<LoadAdminAnalyticsResult> {
  const access: AdminEmailAccessResult = await requireAdminEmailAccess(
    deps.resolveUser,
    deps.adminEmailsRaw
  )

  if (!access.authorized) {
    return {
      ok: false,
      status: access.status,
      reason: access.reason,
      error:
        access.reason === 'unauthenticated'
          ? 'NOT SIGNED IN. SIGN IN WITH AN ADMIN_EMAILS ACCOUNT TO OPEN /ADMIN.'
          : 'ACCESS DENIED. YOUR EMAIL IS NOT ON THE SERVER ADMIN_EMAILS LIST.',
      email: access.email,
    }
  }

  const nowDate = deps.now ? deps.now() : new Date()
  const parsedRange = parseAdminDateRange(query, nowDate)
  if (!parsedRange.ok) {
    return {
      ok: false,
      status: 400,
      reason: 'invalid_range',
      error: parsedRange.error,
      email: access.user.email,
    }
  }

  const range: AdminDateRange = parsedRange.range
  const formulas = deps.formulas ?? FORMULAS_INDEX
  const sections = deps.sections ?? SECTIONS_INDEX
  const admin = deps.getAdminClient()

  const formulaMapJson: Json = formulas.map((f) => ({
    formula_id: f.id,
    section_id: f.section,
  }))

  const [
    activeUsersRes,
    newUsersRes,
    conversionRes,
    formulaStatsRes,
    sectionDropoffRes,
    retentionRes,
  ] = await Promise.all([
    admin.rpc('admin_get_active_users', {
      p_from: range.from,
      p_to: range.to,
    }),
    admin.rpc('admin_get_new_users_per_day', {
      p_from: range.from,
      p_to: range.to,
    }),
    admin.rpc('admin_get_signup_mastery_conversion', {
      p_from: range.from,
      p_to: range.to,
    }),
    admin.rpc('admin_get_formula_stats', {
      p_from: range.fromIso,
      p_to: range.toIso,
    }),
    admin.rpc('admin_get_section_dropoff', {
      p_from: range.fromIso,
      p_to: range.toIso,
      p_formula_map: formulaMapJson,
    }),
    admin.rpc('admin_get_day7_retention', {
      p_from: range.from,
      p_to: range.to,
    }),
  ])

  const rpcErrors = [
    activeUsersRes.error,
    newUsersRes.error,
    conversionRes.error,
    formulaStatsRes.error,
    sectionDropoffRes.error,
    retentionRes.error,
  ].filter(Boolean)

  if (rpcErrors.length > 0) {
    return {
      ok: false,
      status: 500,
      reason: 'query_error',
      error:
        rpcErrors[0]?.message ??
        'METRICS QUERY FAILED. WIDEN THE DATE RANGE OR REFRESH IN A MOMENT.',
      email: access.user.email,
    }
  }

  const activeUsers = normalizeActiveUsers(
    (activeUsersRes.data ?? []) as unknown as RawActiveUsersRpcRow[]
  )
  const newUsersPerDay = normalizeNewUsersPerDay(
    (newUsersRes.data ?? []) as unknown as RawNewUsersRpcRow[]
  )
  const conversionByDay = normalizeConversionByDay(
    (conversionRes.data ?? []) as unknown as RawConversionRpcRow[]
  )
  const formulaStats = mergeFormulaAnalytics(
    (formulaStatsRes.data ?? []) as unknown as RawFormulaStatsRpcRow[],
    formulas
  )
  const flaggedFormulas = formulaStats.filter((f) => f.needsBetterExplanation)
  const sectionDropoff = mergeSectionDropoff(
    (sectionDropoffRes.data ?? []) as unknown as RawSectionDropoffRpcRow[],
    sections
  )
  const day7Retention = normalizeCohortRetention(
    (retentionRes.data ?? []) as unknown as RawRetentionRpcRow[]
  )

  const summary = summarizeAdminKpis({
    activeUsers,
    newUsersPerDay,
    conversionByDay,
    formulaStats,
    day7Retention,
  })

  const supportLink = await loadSupportLinkAnalytics(admin, range.fromIso, range.toIso)

  return {
    ok: true,
    status: 200,
    snapshot: {
      adminEmail: access.user.email,
      generatedAt: nowDate.toISOString(),
      range,
      summary,
      activeUsers,
      newUsersPerDay,
      conversionByDay,
      formulaStats,
      flaggedFormulas,
      sectionDropoff,
      day7Retention,
      supportLink,
    },
  }
}

async function loadSupportLinkAnalytics(
  admin: SupabaseClient<Database>,
  fromIso: string,
  toIso: string
) {
  const clicksByPlacement = {
    header: 0,
    footer: 0,
    dashboard: 0,
    thank_you: 0,
    support_page: 0,
  }
  let totalVisitors = 0
  let totalClicks = 0

  try {
    const [clicksRes, visitorsRes] = await Promise.all([
      admin
        .from('events')
        .select('payload')
        .eq('type', 'support_click')
        .gte('created_at', fromIso)
        .lte('created_at', toIso),
      admin
        .from('events')
        .select('user_id')
        .eq('type', 'page_view')
        .gte('created_at', fromIso)
        .lte('created_at', toIso),
    ])

    if (!clicksRes.error && Array.isArray(clicksRes.data)) {
      for (const row of clicksRes.data as Array<{ payload?: { placement?: unknown } | null }>) {
        const placement = row.payload?.placement
        if (
          placement === 'header' ||
          placement === 'footer' ||
          placement === 'dashboard' ||
          placement === 'thank_you' ||
          placement === 'support_page'
        ) {
          clicksByPlacement[placement] += 1
          totalClicks += 1
        }
      }
    }

    if (!visitorsRes.error && Array.isArray(visitorsRes.data)) {
      const distinctUsers = new Set<string>()
      for (const row of visitorsRes.data as Array<{ user_id?: string | null }>) {
        if (typeof row.user_id === 'string' && row.user_id.length > 0) {
          distinctUsers.add(row.user_id)
        }
      }
      totalVisitors = distinctUsers.size
    }
  } catch {
    // Non-critical card: degrade gracefully if query fails.
  }

  const hasEnoughData = totalVisitors >= 100
  const clickRatePer100Visitors =
    hasEnoughData && totalVisitors > 0 ? Math.round((totalClicks / totalVisitors) * 10000) / 100 : null

  return {
    totalVisitors,
    totalClicks,
    clicksByPlacement,
    clickRatePer100Visitors,
    hasEnoughData,
  }
}

const VALID_DATASETS = new Set<AdminCsvDataset>([
  'full',
  'active_users',
  'new_users',
  'conversion',
  'formulas',
  'sections',
  'cohorts',
])

/**
 * Shared HTTP handler for GET /api/admin/analytics (JSON or CSV download).
 */
export async function handleAdminAnalyticsRequest(
  searchParams: URLSearchParams,
  deps: AdminAnalyticsDeps
): Promise<Response> {
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const preset = searchParams.get('preset')
  const format = searchParams.get('format')?.toLowerCase() ?? 'json'
  const rawDataset = searchParams.get('dataset')?.toLowerCase() ?? 'full'

  if (format !== 'json' && format !== 'csv') {
    return NextResponse.json(
      { error: 'INVALID FORMAT. PASS FORMAT=JSON OR FORMAT=CSV.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (!VALID_DATASETS.has(rawDataset as AdminCsvDataset)) {
    return NextResponse.json(
      {
        error:
          'INVALID DATASET. PICK ONE OF FULL, ACTIVE_USERS, SIGNUPS, FORMULAS, SECTIONS, OR COHORTS.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const result = await loadAdminAnalytics({ from, to, preset }, deps)

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, reason: result.reason },
      { status: result.status, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (format === 'csv') {
    const csv = exportAdminCsv(result.snapshot, rawDataset as AdminCsvDataset)
    return new NextResponse(csv.content, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csv.filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  }

  return NextResponse.json(result.snapshot, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  })
}
