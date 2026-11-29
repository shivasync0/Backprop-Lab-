import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { readFileSync } from 'fs'
import {
  loadAndValidateContentDir,
  validateAndBuildIndexes,
  validateMdxSource,
  validatePrerequisiteGraph,
  type ParsedFormulaFile,
} from '@/lib/content-validator'
import { formulaFrontmatterSchema, type FormulaFrontmatter } from '@/lib/content-schema'
import { SECTIONS, SECTION_IDS } from '@/lib/sections'
import { FORMULAS_BY_ID, FORMULAS_INDEX, SECTIONS_BY_ID, SECTIONS_INDEX } from '@/lib/generated'

function makeValidFrontmatter(overrides: Partial<FormulaFrontmatter> = {}): FormulaFrontmatter {
  return {
    id: 'sample-formula',
    title: 'Sample Formula',
    section: 'probability-and-entropy',
    order: 1,
    prerequisites: [],
    difficulty: 2,
    estMinutes: 10,
    sources: [{ title: 'Paper', url: 'https://arxiv.org/abs/1706.03762' }],
    quiz: [
      {
        type: 'mcq',
        prompt: 'Question 1?',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
      },
      {
        type: 'mcq',
        prompt: 'Question 2?',
        options: ['W', 'X', 'Y', 'Z'],
        correctIndex: 3,
      },
      {
        type: 'numeric',
        prompt: 'Compute 1 + 1',
        answer: 2,
        tolerance: 0.01,
        explanation: '1 + 1 equals 2.',
      },
    ],
    ...overrides,
  }
}

describe('Formula frontmatter schema & validator', () => {
  it('defines exactly 20 distinct section ids', () => {
    expect(SECTIONS).toHaveLength(20)
    expect(new Set(SECTION_IDS).size).toBe(20)
    expect(SECTIONS[0]?.paddedNumber).toBe('01')
    expect(SECTIONS[19]?.paddedNumber).toBe('20')
  })

  it('accepts valid frontmatter matching all schema constraints', () => {
    const parsed = formulaFrontmatterSchema.safeParse(makeValidFrontmatter())
    expect(parsed.success).toBe(true)
  })

  it('rejects invalid slug id, unknown section id, and out-of-range difficulty', () => {
    expect(
      formulaFrontmatterSchema.safeParse(makeValidFrontmatter({ id: 'Not_A_Slug' })).success
    ).toBe(false)

    expect(
      formulaFrontmatterSchema.safeParse({
        ...makeValidFrontmatter(),
        section: 'nonexistent-section',
      }).success
    ).toBe(false)

    expect(
      formulaFrontmatterSchema.safeParse({
        ...makeValidFrontmatter(),
        difficulty: 4,
      }).success
    ).toBe(false)

    expect(
      formulaFrontmatterSchema.safeParse({
        ...makeValidFrontmatter(),
        difficulty: 0,
      }).success
    ).toBe(false)
  })

  it('enforces exactly 3 quiz questions: 2 MCQs with 4 options and 1 numeric with explanation', () => {
    const base = makeValidFrontmatter()

    // 3 MCQs instead of 2 MCQ + 1 numeric
    expect(
      formulaFrontmatterSchema.safeParse({
        ...base,
        quiz: [base.quiz[0], base.quiz[1], base.quiz[0]],
      }).success
    ).toBe(false)

    // Only 2 questions
    expect(
      formulaFrontmatterSchema.safeParse({
        ...base,
        quiz: [base.quiz[0], base.quiz[2]],
      }).success
    ).toBe(false)

    // MCQ with 3 options instead of 4
    expect(
      formulaFrontmatterSchema.safeParse({
        ...base,
        quiz: [
          {
            type: 'mcq',
            prompt: 'Bad options',
            options: ['A', 'B', 'C'],
            correctIndex: 0,
          },
          base.quiz[1],
          base.quiz[2],
        ],
      }).success
    ).toBe(false)

    // MCQ with out-of-bounds correctIndex
    expect(
      formulaFrontmatterSchema.safeParse({
        ...base,
        quiz: [
          {
            type: 'mcq',
            prompt: 'Bad index',
            options: ['A', 'B', 'C', 'D'],
            correctIndex: 4,
          },
          base.quiz[1],
          base.quiz[2],
        ],
      }).success
    ).toBe(false)

    // Numeric missing explanation
    expect(
      formulaFrontmatterSchema.safeParse({
        ...base,
        quiz: [
          base.quiz[0],
          base.quiz[1],
          {
            type: 'numeric',
            prompt: 'Missing explanation',
            answer: 1,
            tolerance: 0.1,
            explanation: '',
          },
        ],
      }).success
    ).toBe(false)
  })

  it('rejects malformed YAML and empty MDX body in validateMdxSource', () => {
    const badYaml = `---\nid: [unclosed\n---\n\nHello`
    const res1 = validateMdxSource(badYaml, 'bad.mdx')
    expect(res1.ok).toBe(false)

    const emptyBody = `---\nid: "test-id"\ntitle: "Test"\nsection: "tensors-and-norms"\norder: 1\nprerequisites: []\ndifficulty: 1\nestMinutes: 5\nsources:\n  - title: "Ref"\n    url: "https://example.com"\nquiz:\n  - type: "mcq"\n    prompt: "Q1"\n    options: ["A", "B", "C", "D"]\n    correctIndex: 0\n  - type: "mcq"\n    prompt: "Q2"\n    options: ["A", "B", "C", "D"]\n    correctIndex: 1\n  - type: "numeric"\n    prompt: "Q3"\n    answer: 1\n    tolerance: 0\n    explanation: "Because 1."\n---\n\n   `
    const res2 = validateMdxSource(emptyBody, 'empty.mdx')
    expect(res2.ok).toBe(false)
    if (!res2.ok) {
      expect(res2.errors[0]).toContain('cannot be empty')
    }
  })
})

describe('Prerequisite graph validation & cycle detection', () => {
  it('detects missing prerequisite ids', () => {
    const errors = validatePrerequisiteGraph([
      makeValidFrontmatter({ id: 'attention', prerequisites: ['softmax-missing'] }),
    ])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Missing prerequisite id "softmax-missing"')
  })

  it('detects self-referential cycle (1-node cycle)', () => {
    const errors = validatePrerequisiteGraph([
      makeValidFrontmatter({ id: 'self-loop', prerequisites: ['self-loop'] }),
    ])
    expect(
      errors.some((e) => e.includes('Prerequisite cycle detected: self-loop -> self-loop'))
    ).toBe(true)
  })

  it('detects 2-node prerequisite cycle', () => {
    const errors = validatePrerequisiteGraph([
      makeValidFrontmatter({ id: 'alpha', prerequisites: ['beta'] }),
      makeValidFrontmatter({ id: 'beta', prerequisites: ['alpha'] }),
    ])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Prerequisite cycle detected: alpha -> beta -> alpha')
  })

  it('detects 3-node prerequisite cycle', () => {
    const errors = validatePrerequisiteGraph([
      makeValidFrontmatter({ id: 'a', prerequisites: ['b'] }),
      makeValidFrontmatter({ id: 'b', prerequisites: ['c'] }),
      makeValidFrontmatter({ id: 'c', prerequisites: ['a'] }),
    ])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Prerequisite cycle detected: a -> b -> c -> a')
  })

  it('rejects duplicate formula ids and builds sorted indexes for valid DAGs', () => {
    const validFiles: ParsedFormulaFile[] = [
      {
        filePath: 'b.mdx',
        frontmatter: makeValidFrontmatter({
          id: 'child-formula',
          section: 'attention-mechanisms',
          order: 2,
          estMinutes: 15,
          prerequisites: ['base-formula'],
        }),
        body: 'Child',
      },
      {
        filePath: 'a.mdx',
        frontmatter: makeValidFrontmatter({
          id: 'base-formula',
          section: 'probability-and-entropy',
          order: 1,
          estMinutes: 5,
          prerequisites: [],
        }),
        body: 'Base',
      },
    ]

    const result = validateAndBuildIndexes(validFiles)
    expect(result.valid).toBe(true)
    expect(result.formulas.map((f) => f.id)).toEqual(['base-formula', 'child-formula'])
    expect(result.sections).toHaveLength(20)

    const dupResult = validateAndBuildIndexes([
      validFiles[0]!,
      { ...validFiles[1]!, frontmatter: { ...validFiles[1]!.frontmatter, id: 'child-formula' } },
    ])
    expect(dupResult.valid).toBe(false)
    expect(dupResult.errors.some((e) => e.includes('Duplicate formula id "child-formula"'))).toBe(
      true
    )
  })
})

describe('Repository MDX formula content & emitted indexes', () => {
  it('validates all MDX files in content/formulas and matches emitted generated indexes', () => {
    const rootDir = process.cwd()
    const contentDir = join(rootDir, 'content', 'formulas')
    const result = loadAndValidateContentDir(contentDir, rootDir)

    expect(result.valid, result.errors.join('\n')).toBe(true)
    expect(result.formulas.map((f) => f.id)).toEqual([
      'cross-entropy',
      'softmax',
      'scaled-dot-product-attention',
    ])
    expect(result.sections).toHaveLength(20)

    // Verify emitted generated artifacts match live content validation
    expect(FORMULAS_INDEX).toEqual(result.formulas)
    expect(SECTIONS_INDEX).toEqual(result.sections)
    expect(FORMULAS_BY_ID['cross-entropy']?.section).toBe('probability-and-entropy')
    expect(FORMULAS_BY_ID['softmax']?.section).toBe('probability-and-entropy')
    expect(FORMULAS_BY_ID['scaled-dot-product-attention']?.section).toBe('attention-mechanisms')
    expect(SECTIONS_BY_ID['probability-and-entropy'].formulaIds).toEqual([
      'cross-entropy',
      'softmax',
    ])
    expect(SECTIONS_BY_ID['attention-mechanisms'].formulaIds).toEqual([
      'scaled-dot-product-attention',
    ])
  })

  it('compiles sample formula MDX math with remark-math and rehype-katex', async () => {
    const { compile } = await import('@mdx-js/mdx')
    const remarkFrontmatter = (await import('remark-frontmatter')).default
    const remarkMath = (await import('remark-math')).default
    const rehypeKatex = (await import('rehype-katex')).default

    for (const fileName of [
      'cross-entropy.mdx',
      'softmax.mdx',
      'scaled-dot-product-attention.mdx',
    ]) {
      const mdxPath = join(process.cwd(), 'content', 'formulas', fileName)
      const source = readFileSync(mdxPath, 'utf-8')
      const compiled = String(
        await compile(source, {
          remarkPlugins: [remarkFrontmatter, remarkMath],
          rehypePlugins: [rehypeKatex],
        })
      )

      expect(compiled).toContain('katex')
      expect(compiled).not.toContain('estMinutes:')
    }
  }, 20_000)
})
