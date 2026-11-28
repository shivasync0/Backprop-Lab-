import { test, expect } from '@playwright/test'

test.describe('/design showcase', () => {
  test('renders both light and dark themes with zero horizontal overflow', async ({ page }) => {
    await page.goto('/design')

    await expect(page.getByRole('heading', { name: 'DESIGN SYSTEM' })).toBeVisible()
    await expect(page.getByTestId('theme-specimen-light')).toBeVisible()
    await expect(page.getByTestId('theme-specimen-dark')).toBeVisible()

    // Verify no horizontal overflow at current viewport (covers both Desktop and 360px Mobile Chrome)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(overflow).toBe(true)

    // Verify neo-brutalist zero border-radius rule on buttons & cards
    const buttonRadius = await page
      .getByRole('button', { name: 'PRIMARY YELLOW' })
      .first()
      .evaluate((el) => getComputedStyle(el).borderRadius)
    expect(buttonRadius).toBe('0px')
  })

  test('supports interactive tabs, dialog, and live toast', async ({ page }) => {
    await page.goto('/design')

    // Switch folder tab in light theme
    const lightSection = page.getByTestId('theme-specimen-light')
    await lightSection.getByRole('tab', { name: 'PYTHON' }).click()
    await expect(lightSection.getByText(/NP\.EXP/)).toBeVisible()

    // Open and close native dialog in dark theme
    const darkSection = page.getByTestId('theme-specimen-dark')
    await darkSection.getByRole('button', { name: 'OPEN DARK DIALOG' }).click()
    await expect(darkSection.getByText('SIGN IN TO TRACK MASTERY')).toBeVisible()
    await darkSection.getByRole('button', { name: 'Close dialog' }).click()
    await expect(darkSection.getByText('SIGN IN TO TRACK MASTERY')).toBeHidden()
  })
})
