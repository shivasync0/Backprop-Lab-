import { test, expect, type Page } from '@playwright/test'
import path from 'node:path'

const SUPPORT_URL_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_SUPPORT_URL)
const SCREENSHOTS_DIR =
  'C:/Users/DELL/.gemini/antigravity/brain/9a12ab3b-1a5f-4177-b39b-6587cc311c8b/screenshots'

async function completeMasteryCheck(page: Page) {
  for (let step = 0; step < 3; step += 1) {
    const numericInput = page.getByLabel('Numeric answer')
    if (await numericInput.isVisible()) {
      await numericInput.fill('1')
    } else {
      await page.getByRole('radio').first().click()
    }
    const nextBtn = page.getByRole('button', { name: /NEXT QUESTION/i })
    if (await nextBtn.isVisible()) {
      await nextBtn.click()
    } else {
      await page.getByRole('button', { name: /SUBMIT ANSWERS/i }).click()
    }
  }
}

test.describe('Buy Me a Coffee support link', () => {
  for (const viewport of [
    { name: 'mobile-360', width: 360, height: 640 },
    { name: 'desktop-1280', width: 1280, height: 800 },
  ]) {
    test(`${viewport.name}: footer link matches env config, no third-party requests, no overlap`, async ({
      page,
    }) => {
      const thirdPartyRequests: string[] = []
      page.on('request', (req) => {
        if (req.url().toLowerCase().includes('buymeacoffee.com')) {
          thirdPartyRequests.push(req.url())
        }
      })

      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/')

      const footerLink = page.getByTestId('support-link-footer')
      if (SUPPORT_URL_CONFIGURED) {
        await expect(footerLink).toBeVisible()
        await expect(footerLink).toHaveAttribute('target', '_blank')
        await expect(footerLink).toHaveAttribute('rel', 'noopener noreferrer')

        await footerLink.scrollIntoViewIfNeeded()
        const scrolledBox = await footerLink.boundingBox()
        expect(scrolledBox).not.toBeNull()

        if (viewport.width === 360) {
          const bottomNav = page.getByTestId('mobile-bottom-nav')
          const navBox = await bottomNav.boundingBox()
          if (scrolledBox && navBox) {
            expect(scrolledBox.y + scrolledBox.height).toBeLessThanOrEqual(navBox.y + 1)
          }
        }

        if (viewport.width === 1280) {
          const headerLink = page.getByTestId('support-link-header')
          await expect(headerLink).toBeVisible()
          await expect(headerLink).toHaveAttribute('target', '_blank')
          await expect(headerLink).toHaveAttribute('rel', 'noopener noreferrer')

          await page.getByTestId('site-footer').screenshot({
            path: path.join(SCREENSHOTS_DIR, 'support-footer-light.png'),
          })
          await page.getByTestId('theme-toggle-button').click()
          await page.getByTestId('site-footer').screenshot({
            path: path.join(SCREENSHOTS_DIR, 'support-footer-dark.png'),
          })
        }
      } else {
        await expect(footerLink).toHaveCount(0)
        await expect(page.getByTestId('support-link-header')).toHaveCount(0)
      }

      // Assert zero scripts/iframes/requests to buymeacoffee.com before clicking
      const bmcDomCount = await page.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[src]')).filter((s) =>
          (s.getAttribute('src') ?? '').toLowerCase().includes('buymeacoffee.com')
        )
        const iframes = Array.from(document.querySelectorAll('iframe[src]')).filter((f) =>
          (f.getAttribute('src') ?? '').toLowerCase().includes('buymeacoffee.com')
        )
        return scripts.length + iframes.length
      })
      expect(bmcDomCount).toBe(0)
      expect(thirdPartyRequests).toEqual([])
    })
  }

  test('support page renders cleanly in light and dark mode with no payment scripts', async ({
    page,
  }) => {
    const thirdPartyRequests: string[] = []
    page.on('request', (req) => {
      if (req.url().toLowerCase().includes('buymeacoffee.com')) {
        thirdPartyRequests.push(req.url())
      }
    })

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/support')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    if (SUPPORT_URL_CONFIGURED) {
      const supportLink = page.getByTestId('support-link-support_page')
      await expect(supportLink).toBeVisible()
      await expect(supportLink).toHaveAttribute('target', '_blank')
      await expect(supportLink).toHaveAttribute('rel', 'noopener noreferrer')

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, 'support-page-light.png'),
        fullPage: true,
      })
      await page.getByTestId('theme-toggle-button').click()
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, 'support-page-dark.png'),
        fullPage: true,
      })
    }
    expect(thirdPartyRequests).toEqual([])
  })

  test('thank-you card appears once after mastery check and stays hidden for 7 days', async ({
    page,
  }) => {
    test.skip(!SUPPORT_URL_CONFIGURED, 'Requires NEXT_PUBLIC_SUPPORT_URL to render thank-you card')

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.addInitScript(() => {
      window.localStorage.setItem('backprop_first_visit_notice_ack_v1', '1')
    })

    await page.route('**/api/quiz/submit', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          passed: true,
          score: 3,
          results: [
            { questionIndex: 0, correct: true, explanation: 'Correct.' },
            { questionIndex: 1, correct: true, explanation: 'Correct.' },
            { questionIndex: 2, correct: true, explanation: 'Correct.' },
          ],
          newState: 'MASTERED',
          nextReviewAt: new Date(Date.now() + 86400000).toISOString(),
        }),
      })
    })

    await page.goto('/learn/probability-and-entropy/softmax')
    await completeMasteryCheck(page)

    const thankYouCard = page.getByTestId('support-thank-you-card')
    await expect(thankYouCard).toBeVisible()
    await thankYouCard.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'support-thank-you-light.png'),
    })
    await page.getByTestId('theme-toggle-button').click()
    await thankYouCard.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'support-thank-you-dark.png'),
    })

    // Reloading within 7 days must NOT show the thank-you card again
    await page.reload()
    await completeMasteryCheck(page)
    await expect(page.getByTestId('quiz-results')).toBeVisible()
    await expect(page.getByTestId('support-thank-you-card')).toHaveCount(0)
  })
})
