import { test, expect } from '@playwright/test'
import { mkdirSync } from 'fs'
import { join } from 'path'

const AUDIT_ROUTES = [
  '/',
  '/learn',
  '/learn/probability-and-entropy',
  '/learn/probability-and-entropy/cross-entropy',
  '/dashboard',
  '/review',
  '/settings',
  '/design',
  '/privacy',
  '/leaderboard',
  '/changelog',
  '/feedback',
]

const SCREENSHOT_DIR =
  'C:/Users/DELL/.gemini/antigravity/brain/9a12ab3b-1a5f-4177-b39b-6587cc311c8b/screenshots'

test.describe('STYLE.md visual, mobile tap-target & reduced-motion audit', () => {
  test('enforces >=44px tap targets, zero overflow, zero rotated clipping, and reduced motion at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })

    for (const route of AUDIT_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' })

      const res = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth
        const smallTargets: Array<{ tag: string; text: string; w: number; h: number }> = []
        const els = Array.from(
          document.querySelectorAll(
            'a, button, input, select, textarea, summary, [role="button"], [role="tab"]'
          )
        )
        for (const el of els) {
          if (el.classList.contains('skip-link')) continue
          // Exempt mid-sentence prose links inside <p>
          if (el.tagName === 'A' && el.closest('p')) continue

          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          const style = getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden') continue

          // Checkboxes inside a >=44px wrapping <label> satisfy tap-target sizing
          if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox') {
            const labelRect = el.closest('label')?.getBoundingClientRect()
            if (labelRect && labelRect.height >= 44 && labelRect.width >= 44) continue
          }

          if (r.height < 44 || r.width < 44) {
            smallTargets.push({
              tag: el.tagName,
              text: (
                (el as HTMLElement).innerText ||
                el.getAttribute('aria-label') ||
                el.getAttribute('title') ||
                ''
              )
                .trim()
                .slice(0, 45),
              w: Math.round(r.width),
              h: Math.round(r.height),
            })
          }
        }

        const rotatedIssues: Array<{ text: string; left: number; right: number }> = []
        const all = Array.from(document.querySelectorAll('*'))
        for (const el of all) {
          const st = getComputedStyle(el)
          if (st.transform && st.transform !== 'none' && !el.closest('.marquee-track')) {
            const r = el.getBoundingClientRect()
            if (r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1)) {
              rotatedIssues.push({
                text: ((el as HTMLElement).innerText || '').trim().slice(0, 40),
                left: Math.round(r.left),
                right: Math.round(r.right),
              })
            }
          }
        }

        const marquee = document.querySelector('.marquee-track')
        const marqueeAnim = marquee ? getComputedStyle(marquee).animationName : 'none'
        const exclamations = (document.body.innerText.match(/[^\n]*![^\n]*/g) || []).slice(0, 5)
        return { overflow, smallTargets, rotatedIssues, marqueeAnim, exclamations }
      })

      expect(res.overflow, `Horizontal overflow on ${route}`).toBe(false)
      expect(res.smallTargets, `Small tap targets (<44px) on ${route}`).toEqual([])
      expect(res.rotatedIssues, `Rotated element clipped on ${route}`).toEqual([])
      expect(res.exclamations, `Exclamation marks in UI copy on ${route}`).toEqual([])
      expect(res.marqueeAnim).toBe('none')
    }
  })

  test('captures screenshots at 360px, 768px, and 1280px', async ({ page }) => {
    test.setTimeout(90_000)
    mkdirSync(SCREENSHOT_DIR, { recursive: true })
    mkdirSync(join(process.cwd(), 'docs', 'after'), { recursive: true })

    const viewports = [
      { name: '360', width: 360, height: 800 },
      { name: '768', width: 768, height: 1024 },
      { name: '1280', width: 1280, height: 800 },
    ]
    const pages = [
      { slug: 'home', route: '/' },
      { slug: 'learn', route: '/learn' },
      { slug: 'formula', route: '/learn/probability-and-entropy/cross-entropy' },
      { slug: 'dashboard', route: '/dashboard' },
      { slug: 'design', route: '/design' },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      for (const target of pages) {
        await page.goto(target.route, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          path: join(SCREENSHOT_DIR, `${target.slug}-${vp.name}.png`),
          fullPage: false,
        })
        if (
          (vp.name === '360' || vp.name === '1280') &&
          ['home', 'learn', 'formula', 'dashboard'].includes(target.slug)
        ) {
          await page.screenshot({
            path: join(process.cwd(), 'docs', 'after', `${target.slug}-${vp.name}.png`),
            fullPage: true,
          })
        }
      }
    }
  })
})
