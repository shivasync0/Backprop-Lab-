import type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'

export const PASS_RATE_WARNING_THRESHOLD = 0.4
export const MIN_ATTEMPTS_FOR_WARNING = 20
export const NEEDS_EXPLANATION_FLAG = 'NEEDS A BETTER EXPLANATION'
export const DEFAULT_DATE_PRESET = '30d' as const

export type AdminDatePreset = '7d' | '14d' | '30d' | '90d' | 'all' | 'custom'
export type AdminCsvDataset =
  'full' | 'active_users' | 'new_users' | 'conversion' | 'formulas' | 'sections' | 'cohorts'

export interface AdminDateRange {
  from: string
  to: string
  fromIso: string
  toIso: string
  preset: AdminDatePreset
}

export interface ActiveUsersPoint {
  date: string
  dau: number
  wau: number
}

export interface NewUsersPoint {
  date: string
  newUsers: number
}

export interface ConversionPoint {
  date: string
  signups: number
  convertedWithin7d: number
  conversionRate: number | null
  conversionRatePct: number | null
  avgHoursToMastery: number | null
}

export interface FormulaAnalyticsRow {
  formulaId: string
  title: string
  sectionId: string
  sectionNumber: number
  sectionTitle: string
  exposedUsers: number
  readUsers: number
  quizAttemptUsers: number
  quizAttempts: number
  quizPasses: number
  readRate: number | null
  readRatePct: number | null
  quizAttemptRate: number | null
  quizAttemptRatePct: number | null
  passRate: number | null
  passRatePct: number | null
  needsBetterExplanation: boolean
}

export interface SectionDropoffRow {
  sectionId: string
  sectionNumber: number
  paddedNumber: string
  sectionTitle: string
  usersReadOnePlus: number
  usersMasteredFivePlus: number
  dropoffCount: number
  dropoffRate: number | null
  dropoffRatePct: number | null
  fiveMasteryRate: number | null
  fiveMasteryRatePct: number | null
}

export interface CohortRetentionPoint {
  cohortDate: string
  cohortSize: number
  retainedDay7: number
  retentionRate: number | null
  retentionRatePct: number | null
  isMature: boolean
}

export interface AdminKpiSummary {
  latestDau: number
  latestWau: number
  avgDau: number
  totalNewUsers: number
  totalSignupsInRange: number
  convertedWithin7d: number
  signupToMasteryRate: number | null
  matureCohortsCount: number
  matureCohortUsers: number
  matureRetainedDay7: number
  matureDay7RetentionRate: number | null
  totalQuizAttempts: number
  totalQuizPasses: number
  flaggedFormulasCount: number
}

export interface SupportLinkAnalytics {
  totalVisitors: number
  totalClicks: number
  clicksByPlacement: {
    header: number
    footer: number
    dashboard: number
    thank_you: number
    support_page: number
  }
  clickRatePer100Visitors: number | null
  hasEnoughData: boolean
}

export interface AdminAnalyticsSnapshot {
  adminEmail: string
  generatedAt: string
  range: AdminDateRange
  summary: AdminKpiSummary
  activeUsers: ActiveUsersPoint[]
  newUsersPerDay: NewUsersPoint[]
  conversionByDay: ConversionPoint[]
  formulaStats: FormulaAnalyticsRow[]
  flaggedFormulas: FormulaAnalyticsRow[]
  sectionDropoff: SectionDropoffRow[]
  day7Retention: CohortRetentionPoint[]
  supportLink?: SupportLinkAnalytics
}

export interface RawActiveUsersRpcRow {
  activity_date: string
  dau: number | string
  wau: number | string
}

export interface RawNewUsersRpcRow {
  signup_date: string
  new_users: number | string
}

export interface RawConversionRpcRow {
  signup_date: string
  signups: number | string
  converted_within_7d: number | string
  conversion_rate: number | string | null
  avg_hours_to_mastery: number | string | null
}

export interface RawFormulaStatsRpcRow {
  formula_id: string
  exposed_users: number | string
  read_users: number | string
  quiz_attempt_users: number | string
  quiz_attempts: number | string
  quiz_passes: number | string
  read_rate: number | string | null
  quiz_attempt_rate: number | string | null
  pass_rate: number | string | null
  needs_better_explanation: boolean
}

export interface RawSectionDropoffRpcRow {
  section_id: string
  users_read_one_plus: number | string
  users_mastered_five_plus: number | string
  dropoff_count: number | string
  dropoff_rate: number | string | null
  five_mastery_rate: number | string | null
}

export interface RawRetentionRpcRow {
  cohort_date: string
  cohort_size: number | string
  retained_day7: number | string
  retention_rate: number | string | null
  is_mature: boolean
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const MS_PER_DAY = 24 * 60 * 60 * 1000
const ALL_TIME_START_DATE = '2024-01-01'

function toFiniteNumber(value: number | string | null | undefined, fallback = 0): number {
  if (value === null || value === undefined || value === '') return fallback
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function toNullableNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function roundPct(rate: number | null): number | null {
  if (rate === null) return null
  return Math.round(rate * 1000) / 10
}

/**
 * Validates that a string is a real YYYY-MM-DD UTC calendar date.
 */
export function isValidIsoDate(dateStr: string): boolean {
  if (!ISO_DATE_REGEX.test(dateStr)) return false
  const parsed = new Date(`${dateStr}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime())) return false
  return parsed.toISOString().slice(0, 10) === dateStr
}

/**
 * Formats a Date in UTC YYYY-MM-DD notation.
 */
export function toUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * Shifts a valid YYYY-MM-DD UTC date string by deltaDays calendar days.
 */
export function shiftUtcDays(dateStr: string, deltaDays: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`)
  return new Date(base.getTime() + deltaDays * MS_PER_DAY).toISOString().slice(0, 10)
}

/**
 * Computes default or preset-based UTC date bounds inclusive of today.
 */
export function resolveDateRangeFromPreset(
  preset: AdminDatePreset,
  now: Date = new Date()
): AdminDateRange {
  const to = toUtcDateString(now)
  let from: string

  switch (preset) {
    case '7d':
      from = shiftUtcDays(to, -6)
      break
    case '14d':
      from = shiftUtcDays(to, -13)
      break
    case '90d':
      from = shiftUtcDays(to, -89)
      break
    case 'all':
      from = ALL_TIME_START_DATE <= to ? ALL_TIME_START_DATE : to
      break
    case '30d':
    case 'custom':
    default:
      from = shiftUtcDays(to, -29)
      break
  }

  return {
    from,
    to,
    fromIso: `${from}T00:00:00.000Z`,
    toIso: `${to}T23:59:59.999Z`,
    preset: preset === 'custom' ? DEFAULT_DATE_PRESET : preset,
  }
}

export type ParseAdminDateRangeResult =
  { ok: true; range: AdminDateRange } | { ok: false; error: string }

/**
 * Validates URL query / API parameters (`from`, `to`, `preset`) cleanly.
 */
export function parseAdminDateRange(
  input: {
    from?: string | null
    to?: string | null
    preset?: string | null
  },
  now: Date = new Date()
): ParseAdminDateRangeResult {
  const rawFrom = input.from?.trim() || null
  const rawTo = input.to?.trim() || null
  const rawPreset = input.preset?.trim().toLowerCase() || null

  if (!rawFrom && !rawTo) {
    const validPreset: AdminDatePreset =
      rawPreset === '7d' ||
      rawPreset === '14d' ||
      rawPreset === '30d' ||
      rawPreset === '90d' ||
      rawPreset === 'all'
        ? rawPreset
        : DEFAULT_DATE_PRESET
    return { ok: true, range: resolveDateRangeFromPreset(validPreset, now) }
  }

  if (!rawFrom || !rawTo) {
    return {
      ok: false,
      error: 'BOTH FROM AND TO DATES (YYYY-MM-DD) ARE REQUIRED. PICK A RANGE AND RETRY.',
    }
  }

  if (!isValidIsoDate(rawFrom) || !isValidIsoDate(rawTo)) {
    return { ok: false, error: 'INVALID CALENDAR DATE. USE YYYY-MM-DD FOR BOTH DATES.' }
  }

  if (rawFrom > rawTo) {
    return {
      ok: false,
      error: 'FROM DATE CANNOT BE AFTER TO DATE. SWAP THE DATES AND APPLY AGAIN.',
    }
  }

  const preset: AdminDatePreset =
    rawPreset === '7d' ||
    rawPreset === '14d' ||
    rawPreset === '30d' ||
    rawPreset === '90d' ||
    rawPreset === 'all'
      ? rawPreset
      : 'custom'

  return {
    ok: true,
    range: {
      from: rawFrom,
      to: rawTo,
      fromIso: `${rawFrom}T00:00:00.000Z`,
      toIso: `${rawTo}T23:59:59.999Z`,
      preset,
    },
  }
}

/**
 * Flags any formula whose pass rate is strictly below 40% AND has at least 20 attempts.
 */
export function needsBetterExplanation(
  quizAttempts: number,
  passRate: number | null,
  quizPasses?: number
): boolean {
  if (quizAttempts < MIN_ATTEMPTS_FOR_WARNING) return false
  if (typeof quizPasses === 'number' && quizAttempts > 0) {
    return quizPasses / quizAttempts < PASS_RATE_WARNING_THRESHOLD
  }
  if (passRate === null) return false
  return passRate < PASS_RATE_WARNING_THRESHOLD
}

export function normalizeActiveUsers(rows: readonly RawActiveUsersRpcRow[]): ActiveUsersPoint[] {
  return [...rows]
    .map((row) => ({
      date: row.activity_date.slice(0, 10),
      dau: toFiniteNumber(row.dau),
      wau: toFiniteNumber(row.wau),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function normalizeNewUsersPerDay(rows: readonly RawNewUsersRpcRow[]): NewUsersPoint[] {
  return [...rows]
    .map((row) => ({
      date: row.signup_date.slice(0, 10),
      newUsers: toFiniteNumber(row.new_users),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function normalizeConversionByDay(rows: readonly RawConversionRpcRow[]): ConversionPoint[] {
  return [...rows]
    .map((row) => {
      const signups = toFiniteNumber(row.signups)
      const converted = toFiniteNumber(row.converted_within_7d)
      const rawRate = toNullableNumber(row.conversion_rate)
      const conversionRate = rawRate ?? (signups > 0 ? converted / signups : null)
      return {
        date: row.signup_date.slice(0, 10),
        signups,
        convertedWithin7d: converted,
        conversionRate,
        conversionRatePct: roundPct(conversionRate),
        avgHoursToMastery: toNullableNumber(row.avg_hours_to_mastery),
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Merges RPC formula metrics with the full authored curriculum index and evaluates
 * NEEDS A BETTER EXPLANATION flags deterministically from attempt/pass counts.
 */
export function mergeFormulaAnalytics(
  rpcRows: readonly RawFormulaStatsRpcRow[],
  formulas: readonly FormulaIndexEntry[] = FORMULAS_INDEX
): FormulaAnalyticsRow[] {
  const byId = new Map<string, FormulaIndexEntry>(formulas.map((f) => [f.id, f]))
  const rawById = new Map<string, RawFormulaStatsRpcRow>(rpcRows.map((r) => [r.formula_id, r]))

  const allIds = Array.from(
    new Set([...formulas.map((f) => f.id), ...rpcRows.map((r) => r.formula_id)])
  )

  return allIds
    .map((formulaId) => {
      const meta = byId.get(formulaId)
      const raw = rawById.get(formulaId)
      const exposedUsers = toFiniteNumber(raw?.exposed_users)
      const readUsers = toFiniteNumber(raw?.read_users)
      const quizAttemptUsers = toFiniteNumber(raw?.quiz_attempt_users)
      const quizAttempts = toFiniteNumber(raw?.quiz_attempts)
      const quizPasses = toFiniteNumber(raw?.quiz_passes)

      const readRate =
        raw?.read_rate !== undefined
          ? toNullableNumber(raw.read_rate)
          : exposedUsers > 0
            ? readUsers / exposedUsers
            : null
      const quizAttemptRate =
        raw?.quiz_attempt_rate !== undefined
          ? toNullableNumber(raw.quiz_attempt_rate)
          : exposedUsers > 0
            ? quizAttemptUsers / exposedUsers
            : null
      const passRate =
        raw?.pass_rate !== undefined
          ? toNullableNumber(raw.pass_rate)
          : quizAttempts > 0
            ? quizPasses / quizAttempts
            : null

      const flagged = needsBetterExplanation(quizAttempts, passRate, quizPasses)

      return {
        formulaId,
        title: meta?.title ?? formulaId,
        sectionId: meta?.section ?? 'unknown',
        sectionNumber: meta?.sectionNumber ?? 99,
        sectionTitle: meta?.sectionTitle ?? 'Unmapped Section',
        exposedUsers,
        readUsers,
        quizAttemptUsers,
        quizAttempts,
        quizPasses,
        readRate,
        readRatePct: roundPct(readRate),
        quizAttemptRate,
        quizAttemptRatePct: roundPct(quizAttemptRate),
        passRate,
        passRatePct: roundPct(passRate),
        needsBetterExplanation: flagged,
      }
    })
    .sort((a, b) => {
      if (a.needsBetterExplanation !== b.needsBetterExplanation) {
        return a.needsBetterExplanation ? -1 : 1
      }
      if (b.quizAttempts !== a.quizAttempts) {
        return b.quizAttempts - a.quizAttempts
      }
      if (a.sectionNumber !== b.sectionNumber) {
        return a.sectionNumber - b.sectionNumber
      }
      return a.formulaId.localeCompare(b.formulaId)
    })
}

/**
 * Merges RPC section drop-off counts across all 20 curriculum sections ordered 01-20.
 */
export function mergeSectionDropoff(
  rpcRows: readonly RawSectionDropoffRpcRow[],
  sections: readonly SectionIndexEntry[] = SECTIONS_INDEX
): SectionDropoffRow[] {
  const bySection = new Map<string, RawSectionDropoffRpcRow>(
    rpcRows.map((row) => [row.section_id, row])
  )

  return [...sections]
    .sort((a, b) => a.number - b.number)
    .map((sec) => {
      const raw = bySection.get(sec.id)
      const usersReadOnePlus = toFiniteNumber(raw?.users_read_one_plus)
      const usersMasteredFivePlus = toFiniteNumber(raw?.users_mastered_five_plus)
      const dropoffCount =
        raw?.dropoff_count !== undefined
          ? toFiniteNumber(raw.dropoff_count)
          : Math.max(0, usersReadOnePlus - usersMasteredFivePlus)
      const dropoffRate =
        raw?.dropoff_rate !== undefined
          ? toNullableNumber(raw.dropoff_rate)
          : usersReadOnePlus > 0
            ? dropoffCount / usersReadOnePlus
            : null
      const fiveMasteryRate =
        raw?.five_mastery_rate !== undefined
          ? toNullableNumber(raw.five_mastery_rate)
          : usersReadOnePlus > 0
            ? usersMasteredFivePlus / usersReadOnePlus
            : null

      return {
        sectionId: sec.id,
        sectionNumber: sec.number,
        paddedNumber: sec.paddedNumber,
        sectionTitle: sec.title,
        usersReadOnePlus,
        usersMasteredFivePlus,
        dropoffCount,
        dropoffRate,
        dropoffRatePct: roundPct(dropoffRate),
        fiveMasteryRate,
        fiveMasteryRatePct: roundPct(fiveMasteryRate),
      }
    })
}

export function normalizeCohortRetention(
  rows: readonly RawRetentionRpcRow[]
): CohortRetentionPoint[] {
  return [...rows]
    .map((row) => {
      const cohortSize = toFiniteNumber(row.cohort_size)
      const retainedDay7 = toFiniteNumber(row.retained_day7)
      const rawRate = toNullableNumber(row.retention_rate)
      const retentionRate = rawRate ?? (cohortSize > 0 ? retainedDay7 / cohortSize : null)

      return {
        cohortDate: row.cohort_date.slice(0, 10),
        cohortSize,
        retainedDay7,
        retentionRate,
        retentionRatePct: roundPct(retentionRate),
        isMature: Boolean(row.is_mature),
      }
    })
    .sort((a, b) => a.cohortDate.localeCompare(b.cohortDate))
}

export function summarizeAdminKpis(parts: {
  activeUsers: readonly ActiveUsersPoint[]
  newUsersPerDay: readonly NewUsersPoint[]
  conversionByDay: readonly ConversionPoint[]
  formulaStats: readonly FormulaAnalyticsRow[]
  day7Retention: readonly CohortRetentionPoint[]
}): AdminKpiSummary {
  const latestActive = parts.activeUsers[parts.activeUsers.length - 1]
  const totalDau = parts.activeUsers.reduce((acc, p) => acc + p.dau, 0)
  const avgDau =
    parts.activeUsers.length > 0 ? Math.round((totalDau / parts.activeUsers.length) * 10) / 10 : 0

  const totalNewUsers = parts.newUsersPerDay.reduce((acc, p) => acc + p.newUsers, 0)
  const totalSignupsInRange = parts.conversionByDay.reduce((acc, p) => acc + p.signups, 0)
  const convertedWithin7d = parts.conversionByDay.reduce((acc, p) => acc + p.convertedWithin7d, 0)
  const signupToMasteryRate =
    totalSignupsInRange > 0 ? convertedWithin7d / totalSignupsInRange : null

  const matureCohorts = parts.day7Retention.filter((c) => c.isMature && c.cohortSize > 0)
  const matureCohortUsers = matureCohorts.reduce((acc, c) => acc + c.cohortSize, 0)
  const matureRetainedDay7 = matureCohorts.reduce((acc, c) => acc + c.retainedDay7, 0)
  const matureDay7RetentionRate =
    matureCohortUsers > 0 ? matureRetainedDay7 / matureCohortUsers : null

  const totalQuizAttempts = parts.formulaStats.reduce((acc, f) => acc + f.quizAttempts, 0)
  const totalQuizPasses = parts.formulaStats.reduce((acc, f) => acc + f.quizPasses, 0)
  const flaggedFormulasCount = parts.formulaStats.filter((f) => f.needsBetterExplanation).length

  return {
    latestDau: latestActive?.dau ?? 0,
    latestWau: latestActive?.wau ?? 0,
    avgDau,
    totalNewUsers,
    totalSignupsInRange,
    convertedWithin7d,
    signupToMasteryRate,
    matureCohortsCount: matureCohorts.length,
    matureCohortUsers,
    matureRetainedDay7,
    matureDay7RetentionRate,
    totalQuizAttempts,
    totalQuizPasses,
    flaggedFormulasCount,
  }
}

export function formatPercent(rate: number | null, decimals = 1): string {
  if (rate === null || Number.isNaN(rate)) return '—'
  return `${(rate * 100).toFixed(decimals)}%`
}

/**
 * Escapes an individual CSV cell per RFC 4180 and guards against spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }

  let str = String(value)
  // Neutralize Excel/Sheets formula triggers on arbitrary text values
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function buildCsvBlock(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>
): string {
  const headerLine = headers.map(escapeCsvCell).join(',')
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','))
  return [headerLine, ...dataLines].join('\r\n')
}

/**
 * Serializes either a single analytics dataset or the full multi-section report as RFC 4180 CSV.
 */
export function exportAdminCsv(
  snapshot: AdminAnalyticsSnapshot,
  dataset: AdminCsvDataset = 'full'
): { filename: string; content: string } {
  const suffix = `${snapshot.range.from}_to_${snapshot.range.to}`

  if (dataset === 'active_users') {
    return {
      filename: `backprop-admin-active-users-${suffix}.csv`,
      content: buildCsvBlock(
        ['date', 'dau', 'wau'],
        snapshot.activeUsers.map((r) => [r.date, r.dau, r.wau])
      ),
    }
  }

  if (dataset === 'new_users') {
    return {
      filename: `backprop-admin-new-users-${suffix}.csv`,
      content: buildCsvBlock(
        ['signup_date', 'new_users'],
        snapshot.newUsersPerDay.map((r) => [r.date, r.newUsers])
      ),
    }
  }

  if (dataset === 'conversion') {
    return {
      filename: `backprop-admin-conversion-${suffix}.csv`,
      content: buildCsvBlock(
        [
          'signup_date',
          'signups',
          'converted_within_7d',
          'conversion_rate',
          'avg_hours_to_mastery',
        ],
        snapshot.conversionByDay.map((r) => [
          r.date,
          r.signups,
          r.convertedWithin7d,
          r.conversionRate,
          r.avgHoursToMastery,
        ])
      ),
    }
  }

  if (dataset === 'formulas') {
    return {
      filename: `backprop-admin-formulas-${suffix}.csv`,
      content: buildCsvBlock(
        [
          'formula_id',
          'title',
          'section_number',
          'section_id',
          'exposed_users',
          'read_users',
          'quiz_attempt_users',
          'quiz_attempts',
          'quiz_passes',
          'read_rate',
          'quiz_attempt_rate',
          'pass_rate',
          'needs_better_explanation',
          'flag_label',
        ],
        snapshot.formulaStats.map((r) => [
          r.formulaId,
          r.title,
          r.sectionNumber,
          r.sectionId,
          r.exposedUsers,
          r.readUsers,
          r.quizAttemptUsers,
          r.quizAttempts,
          r.quizPasses,
          r.readRate,
          r.quizAttemptRate,
          r.passRate,
          r.needsBetterExplanation,
          r.needsBetterExplanation ? NEEDS_EXPLANATION_FLAG : '',
        ])
      ),
    }
  }

  if (dataset === 'sections') {
    return {
      filename: `backprop-admin-section-dropoff-${suffix}.csv`,
      content: buildCsvBlock(
        [
          'section_number',
          'section_id',
          'section_title',
          'users_read_one_plus',
          'users_mastered_five_plus',
          'dropoff_count',
          'dropoff_rate',
          'five_mastery_rate',
        ],
        snapshot.sectionDropoff.map((r) => [
          r.paddedNumber,
          r.sectionId,
          r.sectionTitle,
          r.usersReadOnePlus,
          r.usersMasteredFivePlus,
          r.dropoffCount,
          r.dropoffRate,
          r.fiveMasteryRate,
        ])
      ),
    }
  }

  if (dataset === 'cohorts') {
    return {
      filename: `backprop-admin-day7-retention-${suffix}.csv`,
      content: buildCsvBlock(
        ['cohort_date', 'cohort_size', 'retained_day7', 'retention_rate', 'is_mature'],
        snapshot.day7Retention.map((r) => [
          r.cohortDate,
          r.cohortSize,
          r.retainedDay7,
          r.retentionRate,
          r.isMature,
        ])
      ),
    }
  }

  const blocks = [
    '# ACTIVE USERS (DAU & ROLLING 7D WAU)',
    exportAdminCsv(snapshot, 'active_users').content,
    '',
    '# NEW USERS PER DAY',
    exportAdminCsv(snapshot, 'new_users').content,
    '',
    '# SIGNUP TO FIRST MASTERY WITHIN 7 DAYS',
    exportAdminCsv(snapshot, 'conversion').content,
    '',
    '# PER-FORMULA METRICS & FLAGS',
    exportAdminCsv(snapshot, 'formulas').content,
    '',
    '# SECTION DROP-OFF (READ >= 1 VS MASTERED >= 5)',
    exportAdminCsv(snapshot, 'sections').content,
    '',
    '# DAY-7 RETENTION BY SIGNUP COHORT',
    exportAdminCsv(snapshot, 'cohorts').content,
  ]

  return {
    filename: `backprop-admin-full-${suffix}.csv`,
    content: blocks.join('\r\n'),
  }
}
