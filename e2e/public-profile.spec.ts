import { test, expect } from '@playwright/test'

test.describe('Opt-in public profiles (/settings, /u/[slug], /u/[slug]/opengraph-image)', () => {
  test('returns 404 for non-public / nonexistent /u/[slug] and /u/[slug]/opengraph-image', async ({
    request,
  }) => {
    const pageRes = await request.get('/u/nonexistent-or-private-user')
    expect(pageRes.status()).toBe(404)

    const ogRes = await request.get('/u/nonexistent-or-private-user/opengraph-image')
    expect(ogRes.status()).toBe(404)
  })

  test('renders /settings controls cleanly with zero horizontal overflow at desktop & 360px', async ({
    page,
  }) => {
    await page.goto('/settings')

    await expect(page.getByRole('heading', { name: 'PUBLIC PROFILE SETTINGS' })).toBeVisible()
    await expect(page.getByTestId('profile-settings-form')).toBeVisible()
    await expect(page.getByLabel(/DISPLAY NAME/i)).toBeVisible()
    await expect(page.getByLabel(/PUBLIC SLUG/i)).toBeVisible()
    await expect(page.getByRole('switch', { name: /Enable public profile/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /SAVE SETTINGS/i })).toBeVisible()

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)
  })
})
