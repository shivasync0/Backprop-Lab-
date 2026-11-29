import { test, expect } from '@playwright/test'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { startMockSupabaseServer } from './support/mock-supabase-server.mjs'

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

interface MockSupabaseHandle {
  url: string
  getState: () => {
    userCount: number
    profiles: number
    progress: Array<{ formula_id: string; status: string }>
    events: unknown[]
    quizAttempts: unknown[]
    streaks: unknown[]
    userBadges: unknown[]
  }
  close: () => Promise<unknown>
}

async function waitForServerReady(url: string, timeoutMs = 60_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`Timed out waiting for Next server at ${url}`)
}

test.describe('Full authenticated lifecycle (anon -> read -> practiced -> mastered -> dashboard -> delete)', () => {
  test.describe.configure({ mode: 'serial' })

  let mockSupabase: MockSupabaseHandle | null = null
  let nextProc: ChildProcess | null = null
  let baseUrl = ''
  let distDirName = ''

  test.beforeAll(async () => {
    test.setTimeout(120_000)
    mockSupabase = await startMockSupabaseServer()
    const port = await getFreePort()
    baseUrl = `http://127.0.0.1:${port}`
    distDirName = `.next-e2e-${port}`

    const nextBin = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next')
    nextProc = spawn(process.execPath, [nextBin, 'dev', '-p', String(port), '-H', '127.0.0.1'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NEXT_DIST_DIR: distDirName,
        NEXT_PUBLIC_SUPABASE_URL: mockSupabase.url,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'e2e-service-role-key',
        NEXT_PUBLIC_SITE_URL: baseUrl,
      },
      stdio: 'ignore',
    })

    await waitForServerReady(baseUrl)
  })

  test.afterAll(async () => {
    if (nextProc?.pid && !nextProc.killed) {
      if (process.platform === 'win32') {
        try {
          execFileSync('taskkill', ['/pid', String(nextProc.pid), '/T', '/F'], { stdio: 'ignore' })
        } catch {
          // Process already exited
        }
      } else {
        nextProc.kill('SIGTERM')
      }
    }
    if (mockSupabase) {
      await mockSupabase.close()
    }
    if (distDirName) {
      const fullDist = path.join(process.cwd(), distDirName)
      try {
        fs.rmSync(fullDist, { recursive: true, force: true })
      } catch {
        // Ignore transient Windows handle release delay
      }
    }
  })

  test('completes full learner journey from anonymous first visit through deletion', async ({
    page,
  }) => {
    test.setTimeout(120_000)

    // Stub Pyodide CDN so in-browser snippet execution is fast and deterministic offline
    await page.route('https://cdn.jsdelivr.net/pyodide/**', async (route) => {
      if (route.request().url().endsWith('pyodide.mjs')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: `
            export async function loadPyodide() {
              let onStdout = () => {};
              let onStderr = () => {};
              return {
                async loadPackage() {},
                setStdout({ batched }) { onStdout = batched; },
                setStderr({ batched }) { onStderr = batched; },
                async runPythonAsync() {
                  onStdout('cross_entropy: 0.3567');
                },
              };
            }
          `,
        })
        return
      }
      await route.abort()
    })

    // Install fake clock so we can fast-forward useReadTracker & eventTracker intervals cleanly
    await page.clock.install()
    await page.clock.resume()

    // 1. First visit creates an anonymous session
    await page.goto(baseUrl)
    const accountBtn = page.getByTestId('account-menu-button')
    await expect(accountBtn).toContainText('GUEST', { timeout: 20_000 })
    expect(mockSupabase!.getState().userCount).toBe(1)

    // Dismiss first-visit notice cleanly if visible
    const dismissNotice = page.getByTestId('dismiss-first-visit-notice')
    if (await dismissNotice.isVisible()) {
      await dismissNotice.click({ force: true })
    }

    // 2. Reading a formula to >= 70% threshold with fake time marks it READ
    await page.goto(`${baseUrl}/learn/probability-and-entropy/cross-entropy`)
    const stamp = page.getByTestId('formula-state-stamp')
    await expect(stamp).toHaveText('UNSEEN', { timeout: 20_000 })

    // Scroll through 7 of 9 blocks (77.8% >= 70% threshold) and supply input activity
    for (const blockId of [
      '#block-01',
      '#block-02',
      '#block-03',
      '#block-04',
      '#block-05',
      '#block-06',
      '#block-07',
    ]) {
      await page.locator(blockId).scrollIntoViewIfNeeded()
      await page.mouse.move(120, 200)
    }

    // Pause clock and advance fake time past 20s active read threshold + 5s event flush interval
    const readNow = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(readNow + 2_000)
    await page.clock.runFor(12_000)
    await page.mouse.move(140, 220)
    await page.clock.runFor(10_000)
    await expect(stamp).toHaveText('READ')

    await page.clock.runFor(6_000)
    await page.clock.resume()
    await expect
      .poll(
        () =>
          mockSupabase!.getState().progress.find((p) => p.formula_id === 'cross-entropy')?.status
      )
      .toBe('read')

    // Verify READ persists across reload
    await page.reload()
    await expect(page.getByTestId('formula-state-stamp')).toHaveText('READ', { timeout: 20_000 })

    // 3. Running a snippet marks it PRACTICED
    await page.locator('#block-06').scrollIntoViewIfNeeded()
    await page.getByTestId('python-run-btn').click()
    await expect(page.getByTestId('python-stdout')).toContainText('cross_entropy: 0.3567', {
      timeout: 15_000,
    })
    await expect(page.getByTestId('formula-state-stamp')).toHaveText('PRACTICED')

    const runNow = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(runNow + 2_000)
    await page.clock.runFor(6_000)
    await page.clock.resume()
    await expect
      .poll(
        () =>
          mockSupabase!.getState().progress.find((p) => p.formula_id === 'cross-entropy')?.status
      )
      .toBe('practiced')

    // 4. Failing then passing the quiz leads to MASTERED
    const quizBlock = page.locator('#block-08')
    await quizBlock.scrollIntoViewIfNeeded()

    // First attempt: fail (0/3)
    await quizBlock.locator('[data-original-index="1"]').click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await quizBlock.locator('[data-original-index="0"]').click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await quizBlock.getByLabel('Numeric answer').fill('99')
    await quizBlock.getByRole('button', { name: /SUBMIT ANSWERS/i }).click()

    await expect(quizBlock.getByTestId('quiz-results')).toBeVisible({ timeout: 15_000 })
    await expect(quizBlock.getByTestId('quiz-score')).toContainText('0 / 3')
    await expect(quizBlock).toContainText('NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT.')
    await expect(page.getByTestId('formula-state-stamp')).toHaveText('PRACTICED')

    // Second attempt: pass (3/3) -> Q1=0, Q2=2, Q3=2
    await quizBlock.getByRole('button', { name: /TRY AGAIN/i }).click()
    await quizBlock.locator('[data-original-index="0"]').click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await quizBlock.locator('[data-original-index="2"]').click()
    await quizBlock.getByRole('button', { name: /NEXT QUESTION/i }).click()
    await quizBlock.getByLabel('Numeric answer').fill('2')
    await quizBlock.getByRole('button', { name: /SUBMIT ANSWERS/i }).click()

    await expect(quizBlock.getByTestId('quiz-score')).toContainText('3 / 3', { timeout: 15_000 })
    await expect(quizBlock).toContainText('MASTERED. FIRST REVIEW SCHEDULED IN 1 DAY.')
    await expect(page.getByTestId('formula-state-stamp')).toHaveText('MASTERED')

    await expect
      .poll(
        () =>
          mockSupabase!.getState().progress.find((p) => p.formula_id === 'cross-entropy')?.status
      )
      .toBe('mastered')

    // 5. Dashboard blocks update
    await page.goto(`${baseUrl}/dashboard`)
    await expect(page.getByTestId('dashboard-mastery-headline')).toContainText('1 / 3', {
      timeout: 15_000,
    })

    const probSectionCard = page
      .getByTestId('section-progress-card')
      .filter({ hasText: 'Probability & Entropy' })
    await expect(probSectionCard).toContainText('1/2')
    await expect(probSectionCard.locator('[data-state="mastered"]')).toHaveCount(1)

    await expect(page.getByTestId('streak-days-value')).toHaveText('1')
    await expect(page.getByTestId('heatmap-empty-state')).toHaveCount(0)
    await expect(page.getByTestId('badges-panel')).toContainText('FIRST BLOOD')

    // 6. Account deletion removes the data
    await page.goto(`${baseUrl}/settings`)
    await page.getByTestId('delete-confirmation-input').fill('DELETE MY ACCOUNT')
    await page.getByTestId('delete-account-button').click()
    await expect(page.getByTestId('account-deleted-confirmation')).toBeVisible({
      timeout: 15_000,
    })

    const afterDelete = mockSupabase!.getState()
    expect(afterDelete.userCount).toBe(0)
    expect(afterDelete.progress).toHaveLength(0)
    expect(afterDelete.events).toHaveLength(0)
    expect(afterDelete.quizAttempts).toHaveLength(0)
    expect(afterDelete.streaks).toHaveLength(0)
    expect(afterDelete.userBadges).toHaveLength(0)

    // Deleted user is signed out and protected routes require a new session
    const exportAfterDelete = await page.request.get(`${baseUrl}/api/profile/export`)
    expect(exportAfterDelete.status()).toBe(401)

    await page.goto(`${baseUrl}/dashboard`)
    await expect(page).toHaveURL(/\/\?auth=required/)
    expect(mockSupabase!.getState().progress).toHaveLength(0)
  })
})
