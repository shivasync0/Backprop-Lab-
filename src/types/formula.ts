/**
 * Formula content types.
 * Zod schema validation is added in F-11 (MDX Content Pipeline).
 */

export interface FormulaFrontmatter {
  id: string
  title: string
  category: 'llm' | 'rl' | 'shared'
  subcategory: string
  difficulty: 1 | 2 | 3 | 4 | 5
  tags: string[]
  sourcePaper: {
    title: string
    url: string
    year: number
    authors: string[]
  }
  prerequisites: string[]
}

export type FormulaState = 'read' | 'practiced' | 'mastered'

export interface FormulaProgress {
  formulaId: string
  state: FormulaState
  updatedAt: string
}
