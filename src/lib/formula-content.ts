import { readFileSync } from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import { evaluate } from '@mdx-js/mdx'
import * as runtime from 'react/jsx-runtime'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import type { ComponentType } from 'react'
import type { MDXComponents } from 'mdx/types'
import { FORMULAS_BY_ID, FORMULAS_INDEX, SECTIONS_BY_ID, SECTIONS_INDEX } from '@/lib/generated'
import type { FormulaIndexEntry, SectionId, SectionIndexEntry } from '@/types'

export type FormulaLearningState = 'UNSEEN' | 'READ' | 'PRACTICED' | 'MASTERED'

export interface ParsedMdxSections {
  equation: string
  whatItMeans: string
  whereModelUsesIt: string
  workedExample: string
  numpySnippet: string
}

export interface FormulaDocument {
  meta: FormulaIndexEntry
  section: SectionIndexEntry
  sections: ParsedMdxSections
  prevInSection: FormulaIndexEntry | null
  nextInSection: FormulaIndexEntry | null
  nextUp: FormulaIndexEntry | null
  dependentFormulas: FormulaIndexEntry[]
}

const HEADING_ALIASES: Record<string, keyof ParsedMdxSections> = {
  equation: 'equation',
  'what it means': 'whatItMeans',
  'plain explanation': 'whatItMeans',
  'where a model uses it': 'whereModelUsesIt',
  'worked example': 'workedExample',
  'worked numeric example': 'workedExample',
  'run it': 'numpySnippet',
  'numpy snippet': 'numpySnippet',
}

/**
 * Splits an MDX body into its named `## ` sections while ignoring `#` inside fenced code blocks.
 */
export function parseMdxSections(markdownBody: string): ParsedMdxSections {
  const result: ParsedMdxSections = {
    equation: '',
    whatItMeans: '',
    whereModelUsesIt: '',
    workedExample: '',
    numpySnippet: '',
  }

  const lines = markdownBody.replace(/\r\n/g, '\n').split('\n')
  let activeKey: keyof ParsedMdxSections | null = null
  let inCodeFence = false
  const buckets: Record<keyof ParsedMdxSections, string[]> = {
    equation: [],
    whatItMeans: [],
    whereModelUsesIt: [],
    workedExample: [],
    numpySnippet: [],
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence
    }

    if (!inCodeFence && /^##\s+/.test(trimmed)) {
      const heading = trimmed
        .replace(/^##\s+/, '')
        .trim()
        .toLowerCase()
      activeKey = HEADING_ALIASES[heading] ?? null
      continue
    }

    if (activeKey) {
      buckets[activeKey].push(line)
    }
  }

  result.equation = buckets.equation.join('\n').trim()
  result.whatItMeans = buckets.whatItMeans.join('\n').trim()
  result.whereModelUsesIt = buckets.whereModelUsesIt.join('\n').trim()
  result.workedExample = buckets.workedExample.join('\n').trim()
  result.numpySnippet = stripCodeFence(buckets.numpySnippet.join('\n').trim())

  return result
}

function stripCodeFence(raw: string): string {
  const match = raw.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/)
  return match?.[1] ? match[1].trim() : raw
}

/**
 * Strips LaTeX & Markdown punctuation to produce clean plain-text Open Graph descriptions.
 */
export function toPlainSummary(markdown: string, maxLength = 155): string {
  const cleaned = markdown
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/[`*_#>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (cleaned.length <= maxLength) return cleaned
  return `${cleaned.slice(0, maxLength - 3).trimEnd()}...`
}

/**
 * Returns formulas whose prerequisites include `formulaId`, sorted deterministically.
 */
export function getDependentFormulas(formulaId: string): FormulaIndexEntry[] {
  return FORMULAS_INDEX.filter((item) => item.prerequisites.includes(formulaId)).sort((a, b) => {
    if (a.difficulty !== b.difficulty) return a.difficulty - b.difficulty
    if (a.sectionNumber !== b.sectionNumber) return a.sectionNumber - b.sectionNumber
    if (a.order !== b.order) return a.order - b.order
    return a.id.localeCompare(b.id)
  })
}

/**
 * Returns previous and next formulas within the same section.
 */
export function getPrevNextInSection(formulaId: string): {
  prevInSection: FormulaIndexEntry | null
  nextInSection: FormulaIndexEntry | null
} {
  const formula = FORMULAS_BY_ID[formulaId]
  if (!formula) return { prevInSection: null, nextInSection: null }

  const section = SECTIONS_BY_ID[formula.section]
  const ids = section.formulaIds
  const idx = ids.indexOf(formulaId)
  if (idx === -1) return { prevInSection: null, nextInSection: null }

  const prevId = idx > 0 ? ids[idx - 1] : undefined
  const nextId = idx < ids.length - 1 ? ids[idx + 1] : undefined

  return {
    prevInSection: prevId ? (FORMULAS_BY_ID[prevId] ?? null) : null,
    nextInSection: nextId ? (FORMULAS_BY_ID[nextId] ?? null) : null,
  }
}

/**
 * Reads and parses a single formula document for static generation at build time.
 */
export function getFormulaDocument(
  sectionSlug: string,
  formulaSlug: string
): FormulaDocument | null {
  const meta = FORMULAS_BY_ID[formulaSlug]
  if (!meta || meta.section !== sectionSlug) {
    return null
  }

  const section = SECTIONS_BY_ID[meta.section]
  const absPath = join(process.cwd(), meta.filePath)
  const raw = readFileSync(absPath, 'utf-8')
  const { content } = matter(raw)

  const sections = parseMdxSections(content)
  const { prevInSection, nextInSection } = getPrevNextInSection(meta.id)
  const dependentFormulas = getDependentFormulas(meta.id)

  return {
    meta,
    section,
    sections,
    prevInSection,
    nextInSection,
    nextUp: dependentFormulas[0] ?? null,
    dependentFormulas,
  }
}

/**
 * Returns all static section route params for /learn/[section].
 */
export function getAllSectionParams(): Array<{ section: SectionId }> {
  return SECTIONS_INDEX.map((section) => ({ section: section.id }))
}

/**
 * Returns all static formula route params for /learn/[section]/[formula].
 */
export function getAllFormulaParams(): Array<{ section: SectionId; formula: string }> {
  return FORMULAS_INDEX.map((formula) => ({
    section: formula.section,
    formula: formula.id,
  }))
}

/**
 * Evaluates a Markdown + LaTeX snippet into a React Component via remark-math + rehype-katex.
 */
export async function compileMathMdx(
  source: string
): Promise<ComponentType<{ components?: MDXComponents }>> {
  const { default: Component } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  })
  return Component
}
