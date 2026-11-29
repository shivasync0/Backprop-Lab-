import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'
import {
  DEFAULT_USER_TIMEZONE,
  HEATMAP_TOTAL_DAYS,
  buildActivityHeatmap,
  buildSectionProgressSummaries,
  computeOverallMastery,
  resolveSafeTimeZone,
  selectContinueFormula,
  selectNextBestFormula,
  type ActivityHeatmapData,
  type ContinueSelection,
  type DashboardEventRow,
  type DashboardProgressRow,
  type OverallMasteryCounts,
  type SectionProgressSummary,
} from '@/lib/dashboard'
import { FORMULAS_BY_ID, FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import { toClientQuizQuestions } from '@/lib/quiz-questions'
import {
  computeOverdueDays,
  computeOverdueMs,
  drawReviewQuestionIndex,
  filterAndOrderDueReviews,
  MS_PER_DAY,
} from '@/lib/review-scheduler'
import type { DueReviewItem } from '@/lib/server/reviews-service'
import type { Database } from '@/types'

export interface StreakSnapshot {
  current: number
  longest: number
  lastActiveDate: string | null
  freezesAvailable: number
}

export interface EarnedBadgeItem {
  id: string
  name: string
  description: string
  awardedAt: string
}

export interface DashboardData {
  authenticated: boolean
  displayName: string | null
  timeZone: string
  mastery: OverallMasteryCounts
  continueSelection: ContinueSelection
  nextBestFormula: FormulaIndexEntry | null
  sections: SectionProgressSummary[]
  heatmap: ActivityHeatmapData
  streak: StreakSnapshot
  dueReviews: DueReviewItem[]
  earnedBadges: EarnedBadgeItem[]
}

export interface DashboardLoaderDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>
  getAdminClient: () => SupabaseClient<Database>
  formulas?: readonly FormulaIndexEntry[]
  sections?: readonly SectionIndexEntry[]
  now?: () => Date
  rng?: () => number
}

/**
 * Returns a clean empty-state dashboard snapshot when unauthenticated or DB isn't configured.
 */
export function buildEmptyDashboardData(
  formulas: readonly FormulaIndexEntry[] = FORMULAS_INDEX,
  sections: readonly SectionIndexEntry[] = SECTIONS_INDEX,
  now: Date = new Date(),
  timeZone: string = DEFAULT_USER_TIMEZONE
): DashboardData {
  const safeTz = resolveSafeTimeZone(timeZone)
  return {
    authenticated: false,
    displayName: null,
    timeZone: safeTz,
    mastery: computeOverallMastery(formulas, []),
    continueSelection: selectContinueFormula(formulas, []),
    nextBestFormula: selectNextBestFormula(formulas, []),
    sections: buildSectionProgressSummaries(sections, formulas, []),
    heatmap: buildActivityHeatmap([], safeTz, now),
    streak: {
      current: 0,
      longest: 0,
      lastActiveDate: null,
      freezesAvailable: 1,
    },
    dueReviews: [],
    earnedBadges: [],
  }
}

/**
 * Loads the complete `/dashboard` control panel snapshot using parallel queries.
 */
export async function getDashboardDataForUser(deps: DashboardLoaderDeps): Promise<DashboardData> {
  const formulas = deps.formulas ?? FORMULAS_INDEX
  const sections = deps.sections ?? SECTIONS_INDEX
  const nowDate = deps.now ? deps.now() : new Date()
  const rng = deps.rng ?? Math.random

  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return buildEmptyDashboardData(formulas, sections, nowDate)
  }

  const admin = deps.getAdminClient()
  // Fetch slightly over 52 weeks so any local UTC offset around midnight fits inside the window
  const eventsSinceIso = new Date(
    nowDate.getTime() - (HEATMAP_TOTAL_DAYS + 2) * MS_PER_DAY
  ).toISOString()

  const [profileRes, progressRes, eventsRes, streakRes, userBadgesRes, badgesRes] =
    await Promise.all([
      admin.from('profiles').select('display_name, timezone').eq('id', user.id).maybeSingle(),
      admin
        .from('progress')
        .select(
          'formula_id, status, quiz_best, first_read_at, practiced_at, mastered_at, last_reviewed_at, next_review_at, review_interval_days, is_decayed, review_count'
        )
        .eq('user_id', user.id),
      admin
        .from('events')
        .select('created_at, type')
        .eq('user_id', user.id)
        .gte('created_at', eventsSinceIso),
      admin
        .from('streaks')
        .select('current, longest, last_active_date, freezes_available')
        .eq('user_id', user.id)
        .maybeSingle(),
      admin
        .from('user_badges')
        .select('badge_id, awarded_at')
        .eq('user_id', user.id)
        .order('awarded_at', { ascending: false }),
      admin.from('badges').select('id, name, description'),
    ])

  const timeZone = resolveSafeTimeZone(profileRes.data?.timezone)
  const displayName = profileRes.data?.display_name ?? null
  const progressRows = (progressRes.data ?? []) as DashboardProgressRow[]
  const eventRows = (eventsRes.data ?? []) as DashboardEventRow[]

  const formulasById: Record<string, FormulaIndexEntry> = Object.fromEntries(
    formulas.map((f) => [f.id, f])
  )

  const orderedDueRows = filterAndOrderDueReviews(
    progressRows.map((row) => ({
      ...row,
      next_review_at: row.next_review_at ?? null,
    })),
    nowDate
  )

  const dueReviews: DueReviewItem[] = []
  for (const row of orderedDueRows) {
    const formula = formulasById[row.formula_id] ?? FORMULAS_BY_ID[row.formula_id]
    if (!formula || !row.next_review_at) continue

    const questionIndex = drawReviewQuestionIndex(formula.quiz.length, rng)
    const sanitizedQuestion = toClientQuizQuestions([formula.quiz[questionIndex]!])[0]!

    dueReviews.push({
      formulaId: formula.id,
      title: formula.title,
      section: formula.section,
      sectionNumber: formula.sectionNumber,
      sectionTitle: formula.sectionTitle,
      difficulty: formula.difficulty,
      reviewIntervalDays: row.review_interval_days ?? 1,
      isDecayed: Boolean(row.is_decayed),
      reviewCount: (row as { review_count?: number | null }).review_count ?? 0,
      masteredAt: row.mastered_at ?? null,
      lastReviewedAt: row.last_reviewed_at ?? null,
      nextReviewAt: row.next_review_at,
      overdueMs: computeOverdueMs(row.next_review_at, nowDate),
      overdueDays: computeOverdueDays(row.next_review_at, nowDate),
      questionIndex,
      question: sanitizedQuestion,
    })
  }

  const badgeCatalog = new Map((badgesRes.data ?? []).map((b) => [b.id, b]))
  const earnedBadges: EarnedBadgeItem[] = (userBadgesRes.data ?? []).map((award) => {
    const meta = badgeCatalog.get(award.badge_id)
    return {
      id: award.badge_id,
      name: meta?.name ?? award.badge_id.toUpperCase(),
      description: meta?.description ?? 'Milestone unlocked.',
      awardedAt: award.awarded_at,
    }
  })

  return {
    authenticated: true,
    displayName,
    timeZone,
    mastery: computeOverallMastery(formulas, progressRows),
    continueSelection: selectContinueFormula(formulas, progressRows),
    nextBestFormula: selectNextBestFormula(formulas, progressRows),
    sections: buildSectionProgressSummaries(sections, formulas, progressRows),
    heatmap: buildActivityHeatmap(eventRows, timeZone, nowDate),
    streak: {
      current: streakRes.data?.current ?? 0,
      longest: streakRes.data?.longest ?? 0,
      lastActiveDate: streakRes.data?.last_active_date ?? null,
      freezesAvailable: streakRes.data?.freezes_available ?? 1,
    },
    dueReviews,
    earnedBadges,
  }
}
