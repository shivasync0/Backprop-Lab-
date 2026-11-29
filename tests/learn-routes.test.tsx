import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  getAllFormulaParams,
  getAllSectionParams,
  getDependentFormulas,
  getFormulaDocument,
  parseMdxSections,
  toPlainSummary,
} from '@/lib/formula-content'
import { FormulaReaderShell, FormulaSlab, FormulaStateStamp } from '@/components/learn'
import { generateMetadata as generateSectionMeta } from '@/app/learn/[section]/page'
import { generateMetadata as generateFormulaMeta } from '@/app/learn/[section]/[formula]/page'

afterEach(() => {
  cleanup()
})

describe('Formula content utilities & static route params', () => {
  it('parses MDX body into structured sections while ignoring # inside code fences', () => {
    const body = `
## Equation

$$a + b = c$$

## Plain Explanation

Plain text explanation.

## Where a Model Uses It

Transformer layer.

## Worked Numeric Example

Let $a = 1$.

## NumPy Snippet

\`\`\`python
# This comment must not break section parsing
import numpy as np
print(1 + 2)
\`\`\`
`
    const parsed = parseMdxSections(body)
    expect(parsed.equation).toBe('$$a + b = c$$')
    expect(parsed.whatItMeans).toBe('Plain text explanation.')
    expect(parsed.whereModelUsesIt).toBe('Transformer layer.')
    expect(parsed.workedExample).toBe('Let $a = 1$.')
    expect(parsed.numpySnippet).toContain('# This comment must not break section parsing')
    expect(parsed.numpySnippet).not.toContain('```')
  })

  it('returns 20 static section params and 3 static formula params', () => {
    expect(getAllSectionParams()).toHaveLength(20)
    expect(getAllFormulaParams()).toEqual([
      { section: 'probability-and-entropy', formula: 'cross-entropy' },
      { section: 'probability-and-entropy', formula: 'softmax' },
      { section: 'attention-mechanisms', formula: 'scaled-dot-product-attention' },
    ])
  })

  it('resolves prerequisite-based Next Up recommendations and rejects mismatched sections', () => {
    const ceDoc = getFormulaDocument('probability-and-entropy', 'cross-entropy')
    expect(ceDoc).not.toBeNull()
    expect(ceDoc?.nextUp?.id).toBe('scaled-dot-product-attention')
    expect(getDependentFormulas('cross-entropy').map((f) => f.id)).toEqual([
      'scaled-dot-product-attention',
    ])

    // Section mismatch returns null
    expect(getFormulaDocument('attention-mechanisms', 'cross-entropy')).toBeNull()
    expect(getFormulaDocument('probability-and-entropy', 'does-not-exist')).toBeNull()
  })

  it('generates clean Open Graph metadata per section and formula', () => {
    const sectionMeta = generateSectionMeta({ params: { section: 'attention-mechanisms' } })
    expect(sectionMeta.title).toBe('06 Attention Mechanisms')
    expect(sectionMeta.openGraph?.url).toBe('/learn/attention-mechanisms')

    const formulaMeta = generateFormulaMeta({
      params: { section: 'probability-and-entropy', formula: 'cross-entropy' },
    })
    expect(formulaMeta.title).toBe('Cross-Entropy Loss — Probability & Entropy')
    expect(formulaMeta.openGraph?.url).toBe('/learn/probability-and-entropy/cross-entropy')
    expect(toPlainSummary('Hello **$x_1$** world')).toBe('Hello x 1 world')
  })
})

describe('Formula learning UI blocks', () => {
  it('renders rotated state stamp in all 4 state colors', () => {
    render(
      <div>
        <FormulaStateStamp state="UNSEEN" />
        <FormulaStateStamp state="READ" />
        <FormulaStateStamp state="PRACTICED" />
        <FormulaStateStamp state="MASTERED" />
      </div>
    )

    expect(screen.getByText('UNSEEN').className).toContain('bg-paper')
    expect(screen.getByText('READ').className).toContain('bg-yellow')
    expect(screen.getByText('PRACTICED').className).toContain('bg-blue')
    expect(screen.getByText('PRACTICED').className).toContain('text-on-blue')
    expect(screen.getByText('MASTERED').className).toContain('bg-green')
    expect(screen.getByText('MASTERED').className).toContain('rotate-3')
  })

  it('renders 8px reading progress bar and yellow-filling numbered TOC cells', () => {
    const toc = [
      { id: 'block-01', number: '01', label: 'Title' },
      { id: 'block-02', number: '02', label: 'Equation' },
    ]

    render(
      <FormulaReaderShell tocItems={toc}>
        <FormulaSlab id="block-01" number="01" tabLabel="TITLE">
          <p>First block</p>
        </FormulaSlab>
        <FormulaSlab id="block-02" number="02" tabLabel="EQUATION">
          <p>Second block</p>
        </FormulaSlab>
      </FormulaReaderShell>
    )

    const bar = screen.getByTestId('reading-progress-bar')
    expect(bar.className).toContain('h-[8px]')

    const tocCell2 = document.querySelector('[data-toc-cell="block-02"]') as HTMLElement
    expect(tocCell2.getAttribute('data-read')).toBe('false')

    fireEvent.click(tocCell2)
    expect(tocCell2.getAttribute('data-read')).toBe('true')
    const num2 = tocCell2.querySelector('[data-toc-number="02"]') as HTMLElement
    expect(num2.className).toContain('bg-yellow')
  })
})
