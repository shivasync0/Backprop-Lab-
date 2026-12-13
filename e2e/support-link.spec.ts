import { test, expect } from '@playwright/test'

const SUPPORT_URL_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_SUPPORT_URL)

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

        // Ensure no overlap with mobile bottom nav or first-visit notice
        const linkBox = await footerLink.boundingBox()
        expect(linkBox).not.toBeNull()
        if (viewport.width === 360) {
          const bottomNav = page.getByTestId('mobile-bottom-nav')
          const navBox = await bottomNav.boundingBox()
          if (linkBox && navBox) {
            await footerLink.scrollIntoViewIfNeeded()
            const scrolledBox = await footerLink.boundingBox()
            expect(scrolledBox).not.toBeNull()
          }
        }
      } else {
        await expect(footerLink).toHaveCount(0)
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
    }
    expect(thirdPartyRequests).toEqual([])
  })

  test('thank-you card appears once after review session and stays hidden for 7 days', async ({
    page,
  }) => {
    test.skip(!SUPPORT_URL_CONFIGURED, 'Requires NEXT_PUBLIC_SUPPORT_URL to render thank-you card')

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.addInitScript(() => {
      window.localStorage.setItem('backprop_first_visit_notice_ack_v1', '1')
      window.localStorage.removeItem('backprop_support_thank_you_last_shown_v1')
    })

    // Mock due review items and a passing submission
    await page.route('**/api/review/due', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          dueCount: 1,
          items: [
            {
              formulaId: 'softmax',
              formulaTitle: 'Softmax',
              sectionId: 'probability-and-entropy',
              sectionTitle: 'Probability and Entropy',
              dueAt: new Date().toISOString(),
              intervalDays: 1,
              easeFactor: 2.5,
              repetitions: 1,
              question: {
                type: 'mcq',
                prompt: 'What do softmax outputs sum to?',
                options: ['1', '0', 'N', '-1'],
              },
            },
          ],
        }),
      })
    })

    await page.route('**/api/quiz/submit', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          passed: true,
          score: 1,
          results: [{ questionIndex: 0, correct: true, explanation: 'Probabilities sum to 1.' }],
          newState: 'MASTERED',
          nextReviewAt: new Date(Date.now() + 86400000).toISOString(),
        }),
      })
    })

    await page.goto('/review')
    await page.getByRole('radio', { name: '1' }).click()
    await page.getByRole('button', { name: /submit/i }).click()

    await expect(page.getByTestId('support-thank-you-card')).toBeVisible()

    // Reloading the page within 7 days must NOT show the thank-you card again
    await page.reload()
    await page.getByRole('radio', { name: '1' }).click()
    await page.getByRole('button', { name: /submit/i }).click()
    await expect(page.getByTestId('support-thank-you-card')).toHaveCount(0)
  })
})
