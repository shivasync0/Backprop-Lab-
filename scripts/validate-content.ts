#!/usr/bin/env tsx
/* eslint-disable no-console */
/**
 * scripts/validate-content.ts
 *
 * Build-time MDX content pipeline:
 * 1. Loads all .mdx files in content/formulas/
 * 2. Validates frontmatter against formulaFrontmatterSchema (Zod)
 * 3. Detects missing prerequisite IDs and dependency cycles
 * 4. Emits typed formulas index and sections index to src/lib/generated/
 *
 * Exits with code 1 on any error so invalid content fails the build.
 */

import { join } from 'path'
import { emitGeneratedIndexes, loadAndValidateContentDir } from '../src/lib/content-validator'

const ROOT_DIR = process.cwd()
const CONTENT_DIR = join(ROOT_DIR, 'content', 'formulas')
const GENERATED_DIR = join(ROOT_DIR, 'src', 'lib', 'generated')

async function main(): Promise<void> {
  const result = loadAndValidateContentDir(CONTENT_DIR, ROOT_DIR)

  if (!result.valid) {
    console.error('validate-content: FAILED')
    for (const error of result.errors) {
      console.error(`  - ${error}`)
    }
    process.exit(1)
  }

  await emitGeneratedIndexes(result, GENERATED_DIR)
  console.log(
    `validate-content: OK (${result.formulas.length} formula(s), ${result.sections.length} section(s) emitted)`
  )
}

main().catch((err) => {
  console.error('validate-content: unexpected error:', err)
  process.exit(1)
})
