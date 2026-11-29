import { expect, test } from '@playwright/test'

test.describe('Admin route server-side ADMIN_EMAILS protection (/admin)', () => {
  test('denies /api/admin/analytics and CSV export when not authenticated as ADMIN_EMAILS', async ({
    request,
  }) => {
    const jsonRes = await request.get('/api/admin/analytics')
    expect([401, 403]).toContain(jsonRes.status())
    const body = (await jsonRes.json()) as { error?: string }
    expect(body.error).toBeTruthy()

    const csvRes = await request.get('/api/admin/analytics?format=csv')
    expect([401, 403]).toContain(csvRes.status())
  })

  test('renders server-gated access denied view on /admin without leaking charts or horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/admin')

    const deniedCard = page.getByTestId('admin-access-denied')
    await expect(deniedCard).toBeVisible()
    await expect(deniedCard).toContainText('ADMIN ACCESS RESTRICTED')
    await expect(deniedCard).toContainText('ADMIN_EMAILS')

    await expect(page.getByTestId('chart-active-users')).toHaveCount(0)
    await expect(page.getByTestId('formula-metrics-table')).toHaveCount(0)

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)
  })
})
