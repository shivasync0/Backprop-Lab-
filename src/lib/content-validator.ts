import matter from 'gray-matter'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { join, relative } from 'path'
import { formulaFrontmatterSchema, type FormulaFrontmatter } from './content-schema'
import { SECTIONS, SECTIONS_BY_ID, type SectionDefinition, type SectionId } from './sections'

export interface ParsedFormulaFile {
  filePath: string
  frontmatter: FormulaFrontmatter
  body: string
}

export interface FormulaIndexEntry extends FormulaFrontmatter {
  filePath: string
  sectionNumber: number
  sectionTitle: string
}

export interface SectionIndexEntry extends SectionDefinition {
  formulaIds: string[]
  formulaCount: number
  totalEstMinutes: number
}

export interface ValidationResult {
  valid: boolean
  errors: string[]
  formulas: FormulaIndexEntry[]
  sections: SectionIndexEntry[]
}

/**
 * Recursively finds all .mdx files inside `dir`, sorted deterministically.
 */
export function findMdxFiles(dir: string): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return []
  }

  const files: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...findMdxFiles(full))
    } else if (full.endsWith('.mdx')) {
      files.push(full)
    }
  }

  return files.sort((a, b) => a.localeCompare(b))
}

/**
 * Parses and validates raw MDX file text against `formulaFrontmatterSchema`.
 */
export function validateMdxSource(
  rawSource: string,
  filePath: string
): { ok: true; data: ParsedFormulaFile } | { ok: false; errors: string[] } {
  let parsed: matter.GrayMatterFile<string>
  try {
    parsed = matter(rawSource)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, errors: [`${filePath}: Invalid YAML frontmatter — ${message}`] }
  }

  const result = formulaFrontmatterSchema.safeParse(parsed.data)
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : 'frontmatter'
      return `${filePath} [${path}]: ${issue.message}`
    })
    return { ok: false, errors: issues }
  }

  if (parsed.content.trim().length === 0) {
    return { ok: false, errors: [`${filePath}: MDX body content cannot be empty`] }
  }

  return {
    ok: true,
    data: {
      filePath,
      frontmatter: result.data,
      body: parsed.content,
    },
  }
}

/**
 * Validates prerequisite references (missing IDs) and detects cycles via 3-color DFS.
 */
export function validatePrerequisiteGraph(formulas: readonly FormulaFrontmatter[]): string[] {
  const errors: string[] = []
  const byId = new Map<string, FormulaFrontmatter>()

  for (const formula of formulas) {
    byId.set(formula.id, formula)
  }

  // 1. Check for missing prerequisite IDs
  for (const formula of formulas) {
    for (const prereqId of formula.prerequisites) {
      if (!byId.has(prereqId)) {
        errors.push(`Missing prerequisite id "${prereqId}" referenced by formula "${formula.id}"`)
      }
    }
  }

  // 2. Detect cycles (0 = unvisited, 1 = visiting, 2 = visited)
  const state = new Map<string, 0 | 1 | 2>()
  const stack: string[] = []
  const reportedCycles = new Set<string>()

  const sortedIds = Array.from(byId.keys()).sort((a, b) => a.localeCompare(b))

  function dfs(currentId: string): void {
    state.set(currentId, 1)
    stack.push(currentId)

    const current = byId.get(currentId)
    if (current) {
      for (const prereqId of current.prerequisites) {
        if (!byId.has(prereqId)) continue

        const prereqState = state.get(prereqId) ?? 0
        if (prereqState === 1) {
          const cycleStart = stack.indexOf(prereqId)
          const cyclePath = [...stack.slice(cycleStart), prereqId]
          const key = [...stack.slice(cycleStart)].sort().join('|')
          if (!reportedCycles.has(key)) {
            reportedCycles.add(key)
            errors.push(`Prerequisite cycle detected: ${cyclePath.join(' -> ')}`)
          }
        } else if (prereqState === 0) {
          dfs(prereqId)
        }
      }
    }

    stack.pop()
    state.set(currentId, 2)
  }

  for (const id of sortedIds) {
    if ((state.get(id) ?? 0) === 0) {
      dfs(id)
    }
  }

  return errors
}

/**
 * Validates an in-memory collection of parsed formula files and builds typed indexes.
 */
export function validateAndBuildIndexes(files: readonly ParsedFormulaFile[]): ValidationResult {
  const errors: string[] = []
  const seenIds = new Map<string, string>()

  for (const file of files) {
    const existing = seenIds.get(file.frontmatter.id)
    if (existing) {
      errors.push(
        `Duplicate formula id "${file.frontmatter.id}" found in ${existing} and ${file.filePath}`
      )
    } else {
      seenIds.set(file.frontmatter.id, file.filePath)
    }
  }

  const graphErrors = validatePrerequisiteGraph(files.map((f) => f.frontmatter))
  errors.push(...graphErrors)

  const formulas: FormulaIndexEntry[] = files
    .map((file) => {
      const sectionMeta = SECTIONS_BY_ID[file.frontmatter.section]
      return {
        ...file.frontmatter,
        filePath: file.filePath,
        sectionNumber: sectionMeta.number,
        sectionTitle: sectionMeta.title,
      }
    })
    .sort((a, b) => {
      if (a.sectionNumber !== b.sectionNumber) return a.sectionNumber - b.sectionNumber
      if (a.order !== b.order) return a.order - b.order
      return a.id.localeCompare(b.id)
    })

  const formulasBySection = new Map<SectionId, FormulaIndexEntry[]>()
  for (const formula of formulas) {
    const list = formulasBySection.get(formula.section) ?? []
    list.push(formula)
    formulasBySection.set(formula.section, list)
  }

  const sections: SectionIndexEntry[] = SECTIONS.map((section) => {
    const sectionFormulas = formulasBySection.get(section.id) ?? []
    return {
      ...section,
      formulaIds: sectionFormulas.map((f) => f.id),
      formulaCount: sectionFormulas.length,
      totalEstMinutes: sectionFormulas.reduce((sum, f) => sum + f.estMinutes, 0),
    }
  })

  return {
    valid: errors.length === 0,
    errors,
    formulas,
    sections,
  }
}

/**
 * Loads all MDX files from `contentDir`, validates schemas & prerequisite graph,
 * and returns typed formulas & sections indexes.
 */
export function loadAndValidateContentDir(
  contentDir: string,
  rootDir: string = process.cwd()
): ValidationResult {
  const mdxPaths = findMdxFiles(contentDir)
  if (mdxPaths.length === 0) {
    return {
      valid: false,
      errors: [`No .mdx formula files found in ${contentDir}`],
      formulas: [],
      sections: [],
    }
  }

  const parsedFiles: ParsedFormulaFile[] = []
  const parseErrors: string[] = []

  for (const fullPath of mdxPaths) {
    const relPath = relative(rootDir, fullPath).replace(/\\/g, '/')
    const raw = readFileSync(fullPath, 'utf-8')
    const result = validateMdxSource(raw, relPath)
    if (result.ok) {
      parsedFiles.push(result.data)
    } else {
      parseErrors.push(...result.errors)
    }
  }

  if (parseErrors.length > 0) {
    return {
      valid: false,
      errors: parseErrors,
      formulas: [],
      sections: [],
    }
  }

  return validateAndBuildIndexes(parsedFiles)
}

/**
 * Writes typed `formulas.ts`, `sections.ts`, and `index.ts` into `outputDir`.
 */
export async function emitGeneratedIndexes(
  result: Pick<ValidationResult, 'formulas' | 'sections'>,
  outputDir: string
): Promise<void> {
  mkdirSync(outputDir, { recursive: true })

  const header = '// AUTO-GENERATED BY scripts/validate-content.ts — DO NOT EDIT MANUALLY.\n\n'

  const formulasCode =
    header +
    `import type { FormulaIndexEntry } from '@/lib/content-validator'\n\n` +
    `export const FORMULAS_INDEX: readonly FormulaIndexEntry[] = ${JSON.stringify(
      result.formulas,
      null,
      2
    )} as const\n\n` +
    `export const FORMULAS_BY_ID: Readonly<Record<string, FormulaIndexEntry>> = Object.fromEntries(\n` +
    `  FORMULAS_INDEX.map((formula) => [formula.id, formula])\n` +
    `)\n`

  const sectionsCode =
    header +
    `import type { SectionIndexEntry } from '@/lib/content-validator'\n` +
    `import type { SectionId } from '@/lib/sections'\n\n` +
    `export const SECTIONS_INDEX: readonly SectionIndexEntry[] = ${JSON.stringify(
      result.sections,
      null,
      2
    )} as const\n\n` +
    `export const SECTIONS_BY_ID: Readonly<Record<SectionId, SectionIndexEntry>> = Object.fromEntries(\n` +
    `  SECTIONS_INDEX.map((section) => [section.id, section])\n` +
    `) as Readonly<Record<SectionId, SectionIndexEntry>>\n`

  const barrelCode =
    header +
    `export { FORMULAS_INDEX, FORMULAS_BY_ID } from './formulas'\n` +
    `export { SECTIONS_INDEX, SECTIONS_BY_ID } from './sections'\n`

  const formatTs = async (source: string, targetPath: string): Promise<string> => {
    try {
      const prettier = await import('prettier')
      const config = await prettier.resolveConfig(targetPath)
      return await prettier.format(source, { ...config, parser: 'typescript' })
    } catch {
      return source
    }
  }

  const formulasPath = join(outputDir, 'formulas.ts')
  const sectionsPath = join(outputDir, 'sections.ts')
  const barrelPath = join(outputDir, 'index.ts')

  writeFileSync(formulasPath, await formatTs(formulasCode, formulasPath), 'utf-8')
  writeFileSync(sectionsPath, await formatTs(sectionsCode, sectionsPath), 'utf-8')
  writeFileSync(barrelPath, await formatTs(barrelCode, barrelPath), 'utf-8')
}
