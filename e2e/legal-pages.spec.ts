import { test, expect } from '@playwright/test'

test.describe('Legal pages (/privacy & /terms) and global footer links', () => {
  test('/privacy and /terms return 200 for logged-out visitors and pass layout checks', async ({
    page,
  }) => {
    for (const route of ['/privacy', '/terms']) {
      const response = await page.goto(route)
      expect(response?.status()).toBe(200)
      await expect(page).toHaveURL(new RegExp(`${route}$`))

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
      expect(noOverflow).toBe(true)
    }

    await page.goto('/privacy')
    await expect(page.getByTestId('google-limited-use-notice')).toContainText(
      "Backprop Lab's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements."
    )
  })

  test('Privacy and Terms appear in the global footer across 5 routes and in the sign-in modal', async ({
    page,
  }) => {
    for (const route of ['/', '/learn', '/privacy', '/terms', '/feedback']) {
      await page.goto(route)
      const footer = page.getByTestId('site-footer')
      await expect(footer).toBeVisible()
      await expect(footer.locator('a[href="/privacy"]')).toBeVisible()
      await expect(footer.locator('a[href="/terms"]')).toBeVisible()
    }

    await page.goto('/')
    const accountBtn = page.locator('[data-testid="top-bar"] nav button').last()
    await accountBtn.click()

    const modalNotice = page.getByTestId('auth-modal-legal-notice')
    await expect(modalNotice).toBeVisible()
    await expect(modalNotice.locator('a[href="/terms"]')).toHaveAttribute('target', '_blank')
    await expect(modalNotice.locator('a[href="/privacy"]')).toHaveAttribute('target', '_blank')
  })
})
