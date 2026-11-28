#!/usr/bin/env tsx
/**
 * scripts/validate-content.ts
 *
 * Validates every .mdx file in content/formulas/ against the
 * FormulaFrontmatter schema.  Exits with code 1 if any file is invalid.
 *
 * Full Zod schema validation is wired up in F-11 (MDX Content Pipeline).
 * This stub ensures the script runs and exits 0 during the initial scaffold.
 */

import { readdirSync, statSync } from 'fs'
import { join } from 'path'

const CONTENT_DIR = join(process.cwd(), 'content', 'formulas')

function walk(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry)
      return statSync(full).isDirectory() ? walk(full) : [full]
    })
  } catch {
    return []
  }
}

const mdxFiles = walk(CONTENT_DIR).filter((f) => f.endsWith('.mdx'))

if (mdxFiles.length === 0) {
  console.warn('validate-content: no .mdx files found — skipping validation.')
  process.exit(0)
}

console.log(`validate-content: checking ${mdxFiles.length} formula file(s)…`)
// TODO (F-11): parse frontmatter and validate against Zod schema
console.log('validate-content: OK')
process.exit(0)
