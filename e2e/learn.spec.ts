import { test, expect } from '@playwright/test'

test.describe('Learning routes (/learn, /learn/[section], /learn/[section]/[formula])', () => {
  test('/learn lists all 20 sections with formula counts and zero overflow', async ({ page }) => {
    await page.goto('/learn')

    await expect(page.getByRole('heading', { name: 'LEARN', exact: true })).toBeVisible()
    const sectionCards = page.locator('[data-section-card]')
    await expect(sectionCards).toHaveCount(20)

    const crossEntropySection = page.locator('[data-section-card="probability-and-entropy"]')
    await expect(crossEntropySection).toContainText('2 FORMULAS')

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)
  })

  test('section page lists formulas with difficulty and navigates to formula page', async ({
    page,
  }) => {
    await page.goto('/learn/probability-and-entropy')

    await expect(
      page.getByRole('heading', { name: 'Probability & Entropy', exact: true })
    ).toBeVisible()
    await expect(page.getByText('DIFFICULTY 1/3').first()).toBeVisible()

    await page.getByRole('link', { name: /Cross-Entropy Loss/i }).click()
    await expect(page).toHaveURL('/learn/probability-and-entropy/cross-entropy')
  })

  test('/learn/[section]/[formula] renders all 9 slabs in order, white equation slab, OG tags, and reading chrome', async ({
    page,
    viewport,
  }) => {
    await page.goto('/learn/probability-and-entropy/cross-entropy')

    // Verify per-page Open Graph metadata
    const ogTitle = await page.locator('meta[property="og:title"]').getAttribute('content')
    expect(ogTitle).toContain('Cross-Entropy Loss')
    const ogType = await page.locator('meta[property="og:type"]').getAttribute('content')
    expect(ogType).toBe('article')

    // Verify all 9 ordered blocks exist in exact sequence
    const blockIds = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-formula-block]')).map((el) => el.id)
    )
    expect(blockIds).toEqual([
      'block-01',
      'block-02',
      'block-03',
      'block-04',
      'block-05',
      'block-06',
      'block-07',
      'block-08',
      'block-09',
    ])

    // Rotated state stamp
    const stamp = page.getByTestId('formula-state-stamp')
    await expect(stamp).toHaveText('UNSEEN')
    const stampTransform = await stamp.evaluate((el) => getComputedStyle(el).transform)
    expect(stampTransform).not.toBe('none')

    // White equation slab with EQUATION corner label and KaTeX output
    const eqBlock = page.locator('#block-02')
    await expect(eqBlock.getByText('EQUATION', { exact: true }).nth(1)).toBeVisible()
    await expect(eqBlock.locator('.katex').first()).toBeVisible()

    // CodeMirror 6 Python runner in block-06 with Run, Reset, Copy and browser-only note
    const runBlock = page.locator('#block-06')
    await expect(runBlock.getByTestId('python-code-editor')).toBeVisible()
    await expect(runBlock.getByTestId('python-run-btn')).toBeVisible()
    await expect(runBlock.getByTestId('python-reset-btn')).toBeVisible()
    await expect(runBlock.getByTestId('python-copy-btn')).toBeVisible()
    await expect(runBlock.getByTestId('browser-only-note')).toContainText(
      'CODE RUNS ONLY IN YOUR BROWSER'
    )

    // Mastery check (block-08) renders 1 question at a time with progress and leaks zero answers
    const quizBlock = page.locator('#block-08')
    await expect(quizBlock.getByTestId('mastery-check')).toBeVisible()
    await expect(quizBlock.getByTestId('quiz-progress-label')).toHaveText('QUESTION 1 / 3')
    const initialHtml = await page.content()
    expect(initialHtml).not.toContain('correctIndex')
    expect(initialHtml).not.toContain('2^(-2)')

    // Step through Q1 -> Q2 -> Q3 without server leak
    await quizBlock.getByRole('radio').first().click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await expect(quizBlock.getByTestId('quiz-progress-label')).toHaveText('QUESTION 2 / 3')
    await quizBlock.getByRole('radio').first().click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await expect(quizBlock.getByTestId('quiz-progress-label')).toHaveText('QUESTION 3 / 3')
    await expect(quizBlock.getByLabel('Numeric answer')).toBeVisible()

    // 8px reading-progress bar
    const barHeight = await page
      .getByTestId('reading-progress-bar')
      .evaluate((el) => getComputedStyle(el).height)
    expect(barHeight).toBe('8px')

    // Next up card links to scaled-dot-product-attention (prerequisite = cross-entropy)
    await expect(
      page.locator('#block-09').getByRole('link', { name: /Scaled Dot-Product Attention/i })
    ).toBeVisible()

    // Previous and next links within section
    await expect(page.getByTestId('prev-in-section')).toBeVisible()
    await expect(page.getByTestId('next-in-section')).toBeVisible()

    // Desktop sticky TOC vs mobile hidden TOC
    const toc = page.getByTestId('sticky-toc')
    if (viewport && viewport.width >= 1024) {
      await expect(toc).toBeVisible()
      await expect(toc.locator('[data-toc-cell]')).toHaveCount(9)
    } else {
      await expect(toc).toBeHidden()
    }

    // Flat prose paragraphs (no shadows, no rotation)
    const proseViolations = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll('[data-formula-block] p')).filter((p) => {
          const s = getComputedStyle(p)
          return s.transform !== 'none' || s.boxShadow !== 'none'
        }).length
    )
    expect(proseViolations).toBe(0)

    // Zero horizontal overflow (even on 360px mobile with KaTeX matrices)
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)

    // Follow Next up link to Scaled Dot-Product Attention and verify wide KaTeX matrix also fits 360px
    await page
      .locator('#block-09')
      .getByRole('link', { name: /Scaled Dot-Product Attention/i })
      .click()
    await expect(page).toHaveURL('/learn/attention-mechanisms/scaled-dot-product-attention')
    await expect(page.locator('#block-02 .katex').first()).toBeVisible()
    const attentionOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(attentionOverflow).toBe(true)
  })
})
