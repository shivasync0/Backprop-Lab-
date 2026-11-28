import { test, expect } from '@playwright/test'

test.describe('Authentication & TopBar account controls', () => {
  test('renders account trigger cleanly inside TopBar without 360px overflow', async ({ page }) => {
    await page.goto('/')

    const accountBtn = page.getByTestId('account-menu-button')
    await expect(accountBtn).toBeVisible()

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)

    await accountBtn.click()
    await expect(page.getByRole('heading', { name: 'SIGN IN TO BACKPROP LAB' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'SIGN IN WITH GOOGLE' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'SIGN IN WITH GITHUB' })).toBeVisible()
  })

  test('displays clear existing-account conflict message when auth_error=account_exists is returned', async ({
    page,
  }) => {
    await page.goto('/?auth_error=account_exists&provider=google')

    const conflictBox = page.getByTestId('existing-account-conflict')
    await expect(conflictBox).toBeVisible()
    await expect(conflictBox).toContainText('Google already exists')
    await expect(conflictBox).toContainText('guest progress stays safe')
    await expect(page.getByRole('button', { name: 'KEEP GUEST PROGRESS' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'SWITCH TO EXISTING GOOGLE ACCOUNT' })
    ).toBeVisible()
  })
})
