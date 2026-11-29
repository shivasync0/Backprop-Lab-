import type { SectionIndexEntry } from '@/lib/content-validator'
import { SECTIONS_INDEX } from '@/lib/generated/sections'
import type { QualifyingEventKind } from '@/lib/streaks'
import type { ProgressStatus } from '@/types'

export interface BadgeDefinition {
  id: string
  name: string
  description: string
}

export interface AwardedBadgePayload {
  id: string
  name: string
  description: string
  awardedAt: string
}

export interface BadgeEvaluationProgressRow {
  formula_id: string
  status: ProgressStatus
  first_read_at?: string | null
}

export interface BadgeEvaluationContext {
  eventKind: QualifyingEventKind
  progressRows: readonly BadgeEvaluationProgressRow[]
  hasSnippetRunEvent: boolean
  streak: {
    current: number
    longest: number
  }
  sections?: readonly SectionIndexEntry[]
}

export const CORE_BADGES: readonly BadgeDefinition[] = [
  {
    id: 'first-read',
    name: 'READ ONE',
    description:
      'Finished one formula page. Reading is not mastery. Run the code or pass the check next.',
  },
  {
    id: 'first-run',
    name: 'CODE RAN',
    description:
      'Executed your first NumPy block in the browser. Next step: pass the 3-question check.',
  },
  {
    id: 'first-mastery',
    name: 'FIRST BLOOD',
    description:
      'Passed your first server-graded check. One formula proven. Open the next unlocked formula.',
  },
  {
    id: 'ten-mastered',
    name: 'TEN PROVEN',
    description:
      'Mastered 10 formulas with verified checks. Keep clearing overdue reviews so none decay.',
  },
  {
    id: 'seven-day-streak',
    name: 'SEVEN IN A ROW',
    description:
      'Studied on 7 consecutive local days. Read, run code, or pass a check tomorrow to hold it.',
  },
  {
    id: 'thirty-day-streak',
    name: 'NO DAYS OFF',
    description:
      'Held an unbroken 30-day study streak. Keep passing checks and clearing daily reviews.',
  },
] as const

export function getSectionCompleteBadgeId(sectionId: string): string {
  return `section-complete-${sectionId}`
}

export function buildSectionCompleteBadge(section: SectionIndexEntry): BadgeDefinition {
  return {
    id: getSectionCompleteBadgeId(section.id),
    name: `${section.paddedNumber} PROVEN`,
    description: `Mastered every authored formula in ${section.title}. Move to the next unlocked section.`,
  }
}

export function buildAllBadgeDefinitions(
  sections: readonly SectionIndexEntry[] = SECTIONS_INDEX
): BadgeDefinition[] {
  return [...CORE_BADGES, ...sections.map(buildSectionCompleteBadge)]
}

export const ALL_BADGES: readonly BadgeDefinition[] = buildAllBadgeDefinitions(SECTIONS_INDEX)
export const BADGES_BY_ID: Readonly<Record<string, BadgeDefinition>> = Object.fromEntries(
  ALL_BADGES.map((badge) => [badge.id, badge])
)

/**
 * Pure badge evaluator returning every badge whose unlock criteria are satisfied.
 */
export function evaluateEligibleBadges(ctx: BadgeEvaluationContext): BadgeDefinition[] {
  const sections = ctx.sections ?? SECTIONS_INDEX
  const allDefs = sections === SECTIONS_INDEX ? ALL_BADGES : buildAllBadgeDefinitions(sections)
  const defsById = new Map(allDefs.map((d) => [d.id, d]))

  const eligible: BadgeDefinition[] = []
  const masteredIds = new Set<string>()
  let hasRead = ctx.eventKind === 'read_complete'

  for (const row of ctx.progressRows) {
    if (
      row.status === 'read' ||
      row.status === 'practiced' ||
      row.status === 'mastered' ||
      row.first_read_at != null
    ) {
      hasRead = true
    }
    if (row.status === 'mastered') {
      masteredIds.add(row.formula_id)
    }
  }

  const pushIfDef = (id: string) => {
    const def = defsById.get(id)
    if (def) eligible.push(def)
  }

  if (hasRead) {
    pushIfDef('first-read')
  }

  if (ctx.eventKind === 'snippet_run' || ctx.hasSnippetRunEvent) {
    pushIfDef('first-run')
  }

  if (masteredIds.size >= 1) {
    pushIfDef('first-mastery')
  }

  for (const section of sections) {
    if (
      section.formulaIds.length > 0 &&
      section.formulaIds.every((formulaId) => masteredIds.has(formulaId))
    ) {
      pushIfDef(getSectionCompleteBadgeId(section.id))
    }
  }

  if (masteredIds.size >= 10) {
    pushIfDef('ten-mastered')
  }

  const peakStreak = Math.max(ctx.streak.current, ctx.streak.longest)
  if (peakStreak >= 7) {
    pushIfDef('seven-day-streak')
  }

  if (peakStreak >= 30) {
    pushIfDef('thirty-day-streak')
  }

  return eligible
}

export const BADGES_EARNED_EVENT = 'backprop:badges-earned'

/**
 * Dispatches earned badges to `BadgeToastHost` in the browser.
 */
export function notifyBadgesEarned(
  badges: readonly AwardedBadgePayload[] | undefined | null
): void {
  if (typeof window === 'undefined' || !badges || badges.length === 0) return
  window.dispatchEvent(
    new CustomEvent<{ badges: AwardedBadgePayload[] }>(BADGES_EARNED_EVENT, {
      detail: { badges: [...badges] },
    })
  )
}
