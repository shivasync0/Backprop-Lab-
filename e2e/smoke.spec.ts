import { test, expect } from '@playwright/test'

/**
 * Smoke test — verifies the app renders at all.
 * Full feature E2E tests are added per feature (F-01 → F-12).
 */
test('homepage loads and shows Backprop Lab heading', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Backprop Lab' })).toBeVisible()
})
