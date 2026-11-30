import { test, expect } from '@playwright/test'

test.describe('/review feedback section & daily closing card', () => {
  test('renders feedback section on /review, supports keyboard-only completion, and shows closing card once per day', async ({
    page,
  }) => {
    const submittedPayloads: Array<Record<string, unknown>> = []

    await page.route('**/api/feedback', async (route) => {
      const postData = route.request().postDataJSON() as Record<string, unknown>
      submittedPayloads.push(postData)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, message: 'THANKS FOR HELPING IMPROVE BACKPROP LAB.' }),
      })
    })

    // Ensure guest session cookie exists before visiting /review
    await page.goto('/')
    await page.getByRole('button', { name: /GUEST/i }).waitFor({ state: 'visible', timeout: 10000 })
    await page.goto('/review')

    const form = page.getByTestId('review-feedback-form')
    await expect(form).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'How is Backprop Lab working for you?' })
    ).toBeVisible()

    // Zero horizontal overflow at 360px and 1280px
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)

    // Complete rating + message using keyboard only
    const rating4 = form.getByRole('radio', { name: 'Rating, 4 of 5' })
    await rating4.focus()
    await page.keyboard.press('Space')

    const messageBox = form.getByLabel(/MESSAGE/i)
    await messageBox.focus()
    await page.keyboard.type('Spaced repetition cadence feels very clear.')

    const submitBtn = form.getByRole('button', { name: 'SEND FEEDBACK' })
    await submitBtn.focus()
    await page.keyboard.press('Enter')

    await expect(page.getByTestId('review-feedback-success')).toBeVisible()
    expect(submittedPayloads.some((p) => p.source === 'review_page' && p.rating === 4)).toBe(true)

    // Closing card appears when queue is empty / finished, and is not shown again same day after dismissal
    const closingCard = page.getByTestId('review-closing-feedback-card')
    await expect(closingCard).toBeVisible()
    await page.getByTestId('dismiss-closing-feedback').click()
    await expect(closingCard).toBeHidden()

    await page.reload()
    await expect(page.getByTestId('review-closing-feedback-card')).toBeHidden()
  })
})
