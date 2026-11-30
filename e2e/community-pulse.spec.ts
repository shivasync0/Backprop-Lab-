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

test.describe('Learning Eye header indicator', () => {
  test('is visible, keyboard-accessible, and never overlaps account menu or mobile bottom bar', async ({
    page,
  }) => {
    await page.route('**/api/community-live', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          available: true,
          active_now: 12,
          visitors_today: 48,
          learners_today: 25,
          mastered_24h: 9,
          learners_by_hour: Array.from({ length: 24 }, (_, i) => (i % 4) + 1),
        }),
      })
    })

    await page.goto('/')

    const eyeBtn = page.getByTestId('community-pulse-button')
    await expect(eyeBtn).toBeVisible()
    await expect(page.getByTestId('community-pulse-eye-icon')).toBeVisible()
    await expect(page.getByTestId('community-pulse-live-dot')).toBeVisible()

    const btnBox = await eyeBtn.boundingBox()
    expect(btnBox).not.toBeNull()
    expect(btnBox!.width).toBeGreaterThanOrEqual(44)
    expect(btnBox!.height).toBeGreaterThanOrEqual(44)

    await eyeBtn.focus()
    await page.keyboard.press('Enter')

    const popover = page.getByTestId('community-pulse-popover')
    await expect(popover).toBeVisible()
    await expect(popover).toContainText("WHO'S LEARNING")
    await expect(popover).toContainText('12')
    await expect(popover).toContainText('48')
    await expect(popover).toContainText('25')
    await expect(popover).toContainText('9')
    await expect(page.getByTestId('community-live-hourly-chart')).toBeVisible()

    const popoverBox = await popover.boundingBox()
    expect(popoverBox).not.toBeNull()

    const accountBtn = page.locator('[data-testid="top-bar"] nav button').last()
    const accountBox = await accountBtn.boundingBox()
    if (accountBox && btnBox) {
      expect(boxesOverlap(btnBox, accountBox)).toBe(false)
    }

    const mobileNav = page.getByTestId('mobile-bottom-nav')
    if (await mobileNav.isVisible()) {
      const navBox = await mobileNav.boundingBox()
      expect(navBox).not.toBeNull()
      expect(boxesOverlap(popoverBox!, navBox!)).toBe(false)
    }

    await page.keyboard.press('Escape')
    await expect(popover).toBeHidden()
    await expect(eyeBtn).toBeFocused()
  })

  test('hides numbers below threshold and pauses heartbeats when tab is hidden', async ({
    page,
  }) => {
    await page.clock.install()

    let heartbeatCount = 0
    await page.route('**/api/presence/heartbeat', async (route) => {
      heartbeatCount += 1
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, optedOut: false }),
      })
    })

    await page.route('**/api/community-live', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          available: true,
          active_now: 1,
          visitors_today: 3,
          learners_today: 2,
          mastered_24h: 0,
          learners_by_hour: Array(24).fill(0),
        }),
      })
    })

    await page.goto('/')
    await expect(page.getByTestId('community-pulse-button')).toBeVisible()
    await expect(page.getByTestId('community-pulse-count')).toBeHidden()
    await expect(page.getByTestId('community-pulse-live-dot')).toBeHidden()

    const initialCount = heartbeatCount
    expect(initialCount).toBeGreaterThanOrEqual(1)

    // Hide tab and advance fake clock by 3 minutes -> no heartbeats should fire while hidden
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.clock.runFor(180_000)
    expect(heartbeatCount).toBe(initialCount)

    // Return to visible -> sends once immediately
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.clock.runFor(500)
    expect(heartbeatCount).toBeGreaterThan(initialCount)
  })
})
