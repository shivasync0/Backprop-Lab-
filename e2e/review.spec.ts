import { test, expect } from '@playwright/test'

test.describe('Review queue & top nav due count badge', () => {
  test('renders REVIEW link with count badge in TopBar and /review queue without horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/')

    const reviewLink = page.getByTestId('nav-review-link')
    const reviewBadge = page.getByTestId('nav-review-badge')
    await expect(reviewLink).toBeVisible()
    await expect(reviewBadge).toBeVisible()
    await expect(reviewBadge).toHaveText('0')

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(homeOverflow).toBe(true)

    await reviewLink.click()
    await expect(page).toHaveURL('/review')
    await expect(page.getByRole('heading', { name: 'DUE FOR REVIEW' })).toBeVisible()
    await expect(page.getByTestId('review-queue')).toBeVisible()

    const reviewOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(reviewOverflow).toBe(true)
  })
})
