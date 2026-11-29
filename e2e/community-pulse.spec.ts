import { test, expect } from '@playwright/test'

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  )
}

test.describe('Community Pulse header indicator', () => {
  test('is visible, keyboard-accessible, and never overlaps account menu or mobile bottom bar', async ({
    page,
  }) => {
    await page.route('**/api/community-stats', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          available: true,
          learners_total: 128,
          learners_7d: 42,
          formulas_mastered_total: 310,
          sessions_today: 17,
        }),
      })
    })

    await page.goto('/')

    const pulseBtn = page.getByTestId('community-pulse-button')
    await expect(pulseBtn).toBeVisible()

    const btnBox = await pulseBtn.boundingBox()
    expect(btnBox).not.toBeNull()
    expect(btnBox!.width).toBeGreaterThanOrEqual(44)
    expect(btnBox!.height).toBeGreaterThanOrEqual(44)

    // Keyboard open with Enter
    await pulseBtn.focus()
    await page.keyboard.press('Enter')

    const popover = page.getByTestId('community-pulse-popover')
    await expect(popover).toBeVisible()
    await expect(popover).toContainText('128')
    await expect(popover).toContainText('42')
    await expect(popover).toContainText('310')

    const popoverBox = await popover.boundingBox()
    expect(popoverBox).not.toBeNull()

    // Verify no overlap with AccountMenu button
    const accountBtn = page.locator('[data-testid="top-bar"] nav button').last()
    const accountBox = await accountBtn.boundingBox()
    if (accountBox && btnBox) {
      expect(boxesOverlap(btnBox, accountBox)).toBe(false)
    }

    // On mobile (360px), verify popover sits cleanly above the bottom tab bar
    const mobileNav = page.getByTestId('mobile-bottom-nav')
    if (await mobileNav.isVisible()) {
      const navBox = await mobileNav.boundingBox()
      expect(navBox).not.toBeNull()
      expect(boxesOverlap(popoverBox!, navBox!)).toBe(false)
    }

    // Keyboard close with Escape returns focus to trigger
    await page.keyboard.press('Escape')
    await expect(popover).toBeHidden()
    await expect(pulseBtn).toBeFocused()
  })
})
