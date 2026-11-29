import { test, expect } from '@playwright/test'

test.describe('/dashboard brutalist control panel', () => {
  test('renders 10rem headline, slabs, 20 ProgressBlocks, 52-week heatmap, streak, reviews, badges, and zero overflow', async ({
    page,
    viewport,
  }) => {
    await page.goto('/dashboard')

    const headline = page.getByTestId('dashboard-mastery-headline')
    await expect(headline).toBeVisible()
    await expect(headline).toContainText('0 / 2')

    if (viewport && viewport.width >= 1024) {
      const fontSize = await headline.evaluate((el) => getComputedStyle(el).fontSize)
      expect(fontSize).toBe('160px') // 10rem
    }

    await expect(page.getByTestId('honest-mastery-note')).toContainText(
      'Mastered requires passing the check'
    )
    await expect(page.getByTestId('continue-slab')).toBeVisible()
    await expect(page.getByTestId('next-best-slab')).toBeVisible()
    await expect(page.getByTestId('dashboard-legend')).toBeVisible()
    await expect(page.getByTestId('section-progress-card')).toHaveCount(20)
    await expect(page.getByTestId('activity-heatmap')).toBeVisible()
    await expect(page.getByTestId('activity-heatmap').getByRole('gridcell')).toHaveCount(364)
    await expect(page.getByTestId('streak-stamp')).toContainText('DAYS')
    await expect(page.getByTestId('review-queue')).toBeVisible()
    await expect(page.getByTestId('badges-panel')).toBeVisible()
    await expect(page.getByTestId('empty-start-cta')).toContainText(
      'NOTHING READ YET. START WITH ATTENTION.'
    )

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)
  })
})
