import { test, expect } from '@playwright/test'

test.describe('Keyboard-only navigation & screen-reader accessibility', () => {
  test('home page supports skip link, keyboard Tab navigation, and screen-reader landmarks', async ({
    page,
  }) => {
    await page.goto('/')

    // First Tab lands on the Skip to content link
    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', { name: /skip to content/i })
    await expect(skipLink).toBeFocused()

    // Activating the skip link navigates to #main
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#main$/)

    // Continue tabbing to reach interactive navigation links
    await page.keyboard.press('Tab')
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '')
    expect(['A', 'BUTTON']).toContain(activeTag)

    // Screen-reader landmarks & heading hierarchy
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('navigation').first()).toBeVisible()
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // ProgressBlock renders accessible img role + aria-label
    const progressImgs = page.locator('[role="img"][aria-label*="mastered"]')
    expect(await progressImgs.count()).toBeGreaterThan(0)
  })

  test('formula page supports keyboard-only editor focus, quiz selection, and KaTeX rendering', async ({
    page,
  }) => {
    await page.goto('/learn/probability-and-entropy/cross-entropy')

    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // KaTeX math styles loaded only on formula page
    await expect(page.locator('.katex').first()).toBeVisible()

    // Python code editor is keyboard-focusable without CodeMirror blocking initial load
    const editor = page.getByTestId('python-code-editor')
    await expect(editor).toBeVisible()
    await editor.focus()
    await expect(editor).toBeFocused()

    // Quiz radio options can be selected via keyboard
    const firstRadio = page.getByRole('radio').first()
    await firstRadio.scrollIntoViewIfNeeded()
    await firstRadio.focus()
    await page.keyboard.press('Space')
    await expect(firstRadio).toBeChecked()
  })

  test('dashboard exposes screen-reader ProgressBlocks and activity heatmap grid', async ({
    page,
  }) => {
    await page.goto('/dashboard')

    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // ProgressBlock text alternatives via role="img" + aria-label
    const progressBlocks = page.locator('[role="img"][aria-label*="mastered"]')
    expect(await progressBlocks.count()).toBeGreaterThan(0)

    // Heatmap grid roles if present
    const grids = page.getByRole('grid')
    if ((await grids.count()) > 0) {
      await expect(grids.first()).toBeVisible()
      expect(await page.getByRole('gridcell').count()).toBeGreaterThan(0)
    }
  })

  test('design page switches light/dark theme filter via keyboard without errors', async ({
    page,
  }) => {
    await page.goto('/design')

    await expect(page.getByTestId('theme-specimen-light')).toBeVisible()
    await expect(page.getByTestId('theme-specimen-dark')).toBeVisible()

    const darkButton = page.getByRole('button', { name: 'DARK', exact: true })
    await darkButton.focus()
    await expect(darkButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(darkButton).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('theme-specimen-dark')).toBeVisible()
    await expect(page.getByTestId('theme-specimen-light')).toHaveCount(0)
  })
})
