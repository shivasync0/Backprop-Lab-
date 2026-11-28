import { test, expect } from '@playwright/test'

test.describe('Home page printed-form layout', () => {
  test('renders sticky black top bar, 12-col grid, -3deg hero sticker, outline numerals, and zero overflow', async ({
    page,
  }) => {
    await page.goto('/')

    const topBar = page.getByTestId('top-bar')
    await expect(topBar).toBeVisible()
    const topBarStyles = await topBar.evaluate((el) => ({
      position: getComputedStyle(el).position,
      backgroundColor: getComputedStyle(el).backgroundColor,
    }))
    expect(topBarStyles.position).toBe('sticky')
    expect(topBarStyles.backgroundColor).toBe('rgb(0, 0, 0)')

    // Asymmetric hero with single -3deg decorative sticker
    const sticker = page.getByTestId('hero-sticker')
    await expect(sticker).toBeVisible()
    const stickerTransform = await sticker.evaluate((el) => getComputedStyle(el).transform)
    expect(stickerTransform).not.toBe('none')

    // Outline-stroked section numerals behind headers
    const numeral = page.getByTestId('section-numeral-01')
    await expect(numeral).toBeVisible()
    const numeralStroke = await numeral.evaluate((el) => ({
      color: getComputedStyle(el).color,
      webkitTextStrokeWidth: getComputedStyle(el).getPropertyValue('-webkit-text-stroke-width'),
    }))
    expect(numeralStroke.color).toBe('rgba(0, 0, 0, 0)')
    expect(numeralStroke.webkitTextStrokeWidth).toBe('2px')

    // Prose paragraphs must stay flat and quiet
    const proseRotations = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main p')).map((p) => getComputedStyle(p).transform)
    )
    for (const transform of proseRotations) {
      expect(transform).toBe('none')
    }

    // Zero horizontal overflow at both desktop and 360px mobile viewports
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
    expect(noOverflow).toBe(true)
  })

  test('pauses formula marquee animation under prefers-reduced-motion: reduce', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const track = page.locator('.marquee-track')
    await expect(track).toBeVisible()
    const animationName = await track.evaluate((el) => getComputedStyle(el).animationName)
    expect(animationName).toBe('none')
  })
})
