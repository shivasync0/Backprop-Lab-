/**
 * Formula content and progress types.
 * Frontmatter shape is derived directly from the Zod schema in '@/lib/content-schema'.
 */
export type {
  FormulaFrontmatter,
  FormulaQuizQuestion,
  FormulaSource,
  McqQuizQuestion,
  NumericQuizQuestion,
} from '@/lib/content-schema'
export type { SectionDefinition, SectionId, SectionTrack } from '@/lib/sections'
export type { FormulaIndexEntry, SectionIndexEntry } from '@/lib/content-validator'

export type FormulaState = 'read' | 'practiced' | 'mastered'

export interface FormulaProgress {
  formulaId: string
  state: FormulaState
  updatedAt: string
}
