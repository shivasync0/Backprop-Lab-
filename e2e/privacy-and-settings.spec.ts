import { expect, test } from '@playwright/test'

test.describe('First-visit notice, /privacy, /settings data controls & hidden leaderboard', () => {
  test('shows first-visit notice with /privacy link, dismisses persistently, and renders /privacy cleanly', async ({
    page,
  }) => {
    await page.goto('/')

    const notice = page.getByTestId('first-visit-notice')
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('events')
    await expect(notice).toContainText('progress')
    await expect(notice).toContainText('streaks')

    const privacyLink = page.getByTestId('first-visit-privacy-link')
    await expect(privacyLink).toHaveAttribute('href', '/privacy')

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(homeOverflow).toBe(true)

    await page.getByTestId('dismiss-first-visit-notice').click()
    await expect(notice).toHaveCount(0)

    await page.reload()
    await expect(page.getByTestId('first-visit-notice')).toHaveCount(0)

    await page.goto('/privacy')
    await expect(page.getByRole('heading', { name: 'PRIVACY & DATA POLICY' })).toBeVisible()
    await expect(page.locator('main')).toContainText('zero third-party trackers')

    const privacyOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(privacyOverflow).toBe(true)
  })

  test('renders Export my data, typed Delete my account, and hidden-by-default opt-in leaderboard', async ({
    page,
  }) => {
    await page.goto('/settings')

    await expect(page.getByTestId('export-data-section')).toBeVisible()
    await expect(page.getByTestId('export-my-data-button')).toBeVisible()
    await expect(page.getByTestId('leaderboard-opt-in-switch')).not.toBeChecked()

    await expect(page.getByTestId('delete-account-section')).toBeVisible()
    const deleteBtn = page.getByTestId('delete-account-button')
    await expect(deleteBtn).toBeDisabled()

    await page.getByTestId('delete-confirmation-input').fill('DELETE MY ACCOUNT')
    await expect(deleteBtn).toBeEnabled()

    const settingsOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(settingsOverflow).toBe(true)

    await page.goto('/leaderboard')
    await expect(page.getByTestId('opt-in-leaderboard-panel')).toBeVisible()
    await expect(page.getByTestId('leaderboard-revealed-content')).toHaveCount(0)

    await page.getByTestId('leaderboard-toggle-button').click()
    await expect(page.getByTestId('leaderboard-revealed-content')).toBeVisible()

    const lbOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(lbOverflow).toBe(true)
  })
})
