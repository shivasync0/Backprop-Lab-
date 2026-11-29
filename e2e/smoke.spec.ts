import { test, expect } from '@playwright/test'

/**
 * Smoke test — verifies the app renders at all.
 * Full feature E2E tests are added per feature (F-01 → F-12).
 */
test('homepage loads and shows blunt product voice headline', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'READ THE MATH. RUN IT. PROVE IT.' })
  ).toBeVisible()
})
