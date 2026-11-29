/**
 * Pure dashboard computation functions:
 * - Continue where you left off recommendation
 * - Next best formula (lowest-order unseen with all prerequisites mastered)
 * - 20-section ProgressBlock summaries
 * - 52-week timezone-grouped activity heatmap with 4 fill levels (0..3)
 */

import type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'
import type { ProgressCellState } from '@/components/ui'
import type { ProgressStatus } from '@/types'

export const DEFAULT_USER_TIMEZONE = 'Asia/Kolkata'
export const HEATMAP_WEEKS = 52
export const DAYS_PER_WEEK = 7
export const HEATMAP_TOTAL_DAYS = HEATMAP_WEEKS * DAYS_PER_WEEK // 364

export type HeatmapFillLevel = 0 | 1 | 2 | 3

export interface DashboardProgressRow {
  formula_id: string
  status: ProgressStatus
  quiz_best?: number
  first_read_at?: string | null
  practiced_at?: string | null
  mastered_at?: string | null
  last_reviewed_at?: string | null
  next_review_at?: string | null
  review_interval_days?: number
  is_decayed?: boolean
}

export interface DashboardEventRow {
  created_at: string
  type?: string
}

export interface ActivityHeatmapCell {
  date: string // YYYY-MM-DD in resolved timezone
  count: number
  level: HeatmapFillLevel
  weekIndex: number // 0 .. weeks-1
  dayIndex: number // 0 .. 6
}

export interface ActivityHeatmapData {
  timeZone: string
  startDate: string
  endDate: string
  totalEvents: number
  activeDays: number
  cells: ActivityHeatmapCell[]
}

export interface ContinueSelection {
  mode: 'resume' | 'start' | 'all-mastered'
  formula: FormulaIndexEntry | null
  status: ProgressStatus | null
  hasAnyProgress: boolean
}

export interface SectionProgressSummary {
  section: SectionIndexEntry
  cells: ProgressCellState[]
  counts: {
    total: number
    mastered: number
    practiced: number
    read: number
    unseen: number
  }
}

export interface OverallMasteryCounts {
  mastered: number
  practiced: number
  read: number
  unseen: number
  total: number
}

/**
 * Validates and resolves an IANA timezone string, falling back cleanly to DEFAULT_USER_TIMEZONE or UTC.
 */
export function resolveSafeTimeZone(timeZone: string | null | undefined): string {
  const candidates = [timeZone?.trim(), DEFAULT_USER_TIMEZONE, 'UTC'].filter(Boolean) as string[]
  for (const tz of candidates) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0))
      return tz
    } catch {
      // Try next fallback
    }
  }
  return 'UTC'
}

/**
 * Formats an instant into `YYYY-MM-DD` inside the user's IANA timezone.
 */
export function formatDateInTimezone(
  value: Date | number | string,
  timeZone: string = DEFAULT_USER_TIMEZONE
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`Invalid date passed to formatDateInTimezone: ${String(value)}`)
  }

  const safeTz = resolveSafeTimeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

/**
 * Shifts a `YYYY-MM-DD` date string by `deltaDays` calendar days using UTC date arithmetic.
 */
export function shiftCalendarDate(ymd: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${ymd}`)
  }
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  return new Date(Date.UTC(year, month, day + deltaDays)).toISOString().slice(0, 10)
}

/**
 * Maps daily event counts to four discrete fill levels (`0..3`):
 * - 0: 0 events (paper)
 * - 1: 1-2 events (yellow)
 * - 2: 3-5 events (blue)
 * - 3: 6+ events (green)
 */
export function getHeatmapLevel(count: number): HeatmapFillLevel {
  if (!Number.isFinite(count) || count <= 0) return 0
  if (count <= 2) return 1
  if (count <= 5) return 2
  return 3
}

/**
 * Builds a 52-week (364-day) activity heatmap ending on today's date in the user's timezone.
 */
export function buildActivityHeatmap(
  events: readonly DashboardEventRow[],
  timeZone: string | null | undefined,
  now: Date | number | string = new Date(),
  weeks: number = HEATMAP_WEEKS
): ActivityHeatmapData {
  const safeTz = resolveSafeTimeZone(timeZone)
  const endDate = formatDateInTimezone(now, safeTz)
  const totalDays = Math.max(1, weeks) * DAYS_PER_WEEK
  const startDate = shiftCalendarDate(endDate, -(totalDays - 1))

  const countsByDate = new Map<string, number>()
  for (const event of events) {
    const parsedMs = Date.parse(event.created_at)
    if (!Number.isFinite(parsedMs)) continue
    const localDate = formatDateInTimezone(parsedMs, safeTz)
    if (localDate >= startDate && localDate <= endDate) {
      countsByDate.set(localDate, (countsByDate.get(localDate) ?? 0) + 1)
    }
  }

  const cells: ActivityHeatmapCell[] = []
  let totalEvents = 0
  let activeDays = 0

  for (let i = 0; i < totalDays; i++) {
    const date = shiftCalendarDate(startDate, i)
    const count = countsByDate.get(date) ?? 0
    if (count > 0) {
      totalEvents += count
      activeDays += 1
    }
    cells.push({
      date,
      count,
      level: getHeatmapLevel(count),
      weekIndex: Math.floor(i / DAYS_PER_WEEK),
      dayIndex: i % DAYS_PER_WEEK,
    })
  }

  return {
    timeZone: safeTz,
    startDate,
    endDate,
    totalEvents,
    activeDays,
    cells,
  }
}

/**
 * Sorts formulas cleanly in canonical curriculum order (`sectionNumber`, `order`, `id`).
 */
export function sortFormulasCurriculumOrder(
  formulas: readonly FormulaIndexEntry[]
): FormulaIndexEntry[] {
  return [...formulas].sort(
    (a, b) => a.sectionNumber - b.sectionNumber || a.order - b.order || a.id.localeCompare(b.id)
  )
}

function getResumeActivityTimestamp(row: DashboardProgressRow): number {
  const candidates = [row.practiced_at, row.first_read_at]
    .map((iso) => (iso ? Date.parse(iso) : NaN))
    .filter((ms) => Number.isFinite(ms))
  return candidates.length > 0 ? Math.max(...candidates) : 0
}

/**
 * Selects the "Continue where you left off" formula:
 * - Last formula with status `read` or `practiced` (by most recent practiced_at / first_read_at)
 * - Otherwise the first `unseen` formula in curriculum order
 */
export function selectContinueFormula(
  formulas: readonly FormulaIndexEntry[],
  progressRows: readonly DashboardProgressRow[]
): ContinueSelection {
  const ordered = sortFormulasCurriculumOrder(formulas)
  const progressByFormula = new Map(progressRows.map((row) => [row.formula_id, row]))

  const hasAnyProgress = progressRows.some(
    (row) => row.status === 'read' || row.status === 'practiced' || row.status === 'mastered'
  )

  let bestResume: {
    formula: FormulaIndexEntry
    status: ProgressStatus
    ts: number
    idx: number
  } | null = null

  for (let i = 0; i < ordered.length; i++) {
    const formula = ordered[i]!
    const row = progressByFormula.get(formula.id)
    if (!row || (row.status !== 'read' && row.status !== 'practiced')) continue

    const ts = getResumeActivityTimestamp(row)
    if (bestResume === null || ts > bestResume.ts || (ts === bestResume.ts && i > bestResume.idx)) {
      bestResume = { formula, status: row.status, ts, idx: i }
    }
  }

  if (bestResume) {
    return {
      mode: 'resume',
      formula: bestResume.formula,
      status: bestResume.status,
      hasAnyProgress,
    }
  }

  const firstUnseen = ordered.find((f) => {
    const status = progressByFormula.get(f.id)?.status ?? 'unseen'
    return status === 'unseen'
  })

  if (firstUnseen) {
    return {
      mode: 'start',
      formula: firstUnseen,
      status: 'unseen',
      hasAnyProgress,
    }
  }

  return {
    mode: 'all-mastered',
    formula: null,
    status: null,
    hasAnyProgress,
  }
}

/**
 * Selects the "Next best formula":
 * lowest-order unseen formula whose prerequisites are ALL `mastered`.
 */
export function selectNextBestFormula(
  formulas: readonly FormulaIndexEntry[],
  progressRows: readonly DashboardProgressRow[]
): FormulaIndexEntry | null {
  const ordered = sortFormulasCurriculumOrder(formulas)
  const progressByFormula = new Map(progressRows.map((row) => [row.formula_id, row]))

  for (const formula of ordered) {
    const status = progressByFormula.get(formula.id)?.status ?? 'unseen'
    if (status !== 'unseen') continue

    const prereqsMastered = formula.prerequisites.every(
      (prereqId) => progressByFormula.get(prereqId)?.status === 'mastered'
    )

    if (prereqsMastered) {
      return formula
    }
  }

  return null
}

/**
 * Tallies overall mastered / practiced / read / unseen counts across the curriculum.
 */
export function computeOverallMastery(
  formulas: readonly FormulaIndexEntry[],
  progressRows: readonly DashboardProgressRow[]
): OverallMasteryCounts {
  const progressByFormula = new Map(progressRows.map((row) => [row.formula_id, row]))

  let mastered = 0
  let practiced = 0
  let read = 0
  let unseen = 0

  for (const formula of formulas) {
    const status = progressByFormula.get(formula.id)?.status ?? 'unseen'
    if (status === 'mastered') mastered += 1
    else if (status === 'practiced') practiced += 1
    else if (status === 'read') read += 1
    else unseen += 1
  }

  return {
    mastered,
    practiced,
    read,
    unseen,
    total: formulas.length,
  }
}

/**
 * Builds section-by-section ProgressBlock summaries across all 20 sections.
 */
export function buildSectionProgressSummaries(
  sections: readonly SectionIndexEntry[],
  formulas: readonly FormulaIndexEntry[],
  progressRows: readonly DashboardProgressRow[]
): SectionProgressSummary[] {
  const progressByFormula = new Map(progressRows.map((row) => [row.formula_id, row]))
  const formulasBySection = new Map<string, FormulaIndexEntry[]>()

  for (const formula of sortFormulasCurriculumOrder(formulas)) {
    const list = formulasBySection.get(formula.section) ?? []
    list.push(formula)
    formulasBySection.set(formula.section, list)
  }

  return [...sections]
    .sort((a, b) => a.number - b.number)
    .map((section) => {
      const sectionFormulas = formulasBySection.get(section.id) ?? []
      let mastered = 0
      let practiced = 0
      let read = 0
      let unseen = 0

      const cells: ProgressCellState[] = sectionFormulas.map((formula) => {
        const status = progressByFormula.get(formula.id)?.status ?? 'unseen'
        if (status === 'mastered') {
          mastered += 1
          return 'mastered'
        }
        if (status === 'practiced') {
          practiced += 1
          return 'practiced'
        }
        if (status === 'read') {
          read += 1
          return 'read'
        }
        unseen += 1
        return 'empty'
      })

      return {
        section,
        cells,
        counts: {
          total: sectionFormulas.length,
          mastered,
          practiced,
          read,
          unseen,
        },
      }
    })
}
