import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import {
  ALL_CONTRAST_PAIRS,
  DARK_TOKENS,
  LIGHT_TOKENS,
  contrastRatio,
  passesWcagAA,
  relativeLuminance,
} from '@/lib/design-tokens'

function collectTsxFiles(dir: string): string[] {
  const entries = readdirSync(dir)
  const files: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...collectTsxFiles(full))
    } else if (full.endsWith('.tsx')) {
      files.push(full)
    }
  }
  return files
}

describe('WCAG AA contrast verification', () => {
  it('computes accurate relative luminance and contrast bounds', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5)
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5)
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 2)
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5)
  })

  it.each(ALL_CONTRAST_PAIRS)(
    '$id ($foregroundName $foreground on $backgroundName $background) >= $minRatio:1',
    ({ foreground, background, minRatio }) => {
      const ratio = contrastRatio(foreground, background)
      expect(ratio).toBeGreaterThanOrEqual(minRatio)
      expect(passesWcagAA(foreground, background, minRatio >= 4.5 ? 'normal' : 'large-or-ui')).toBe(
        true
      )
    }
  )

  it('rejects known failing pairs (guarding against theme/accent mismatches)', () => {
    // Ink (#000000) on Blue (#3D5AFE) is ~4.09:1 — fails 4.5:1 normal text (must use paper text)
    expect(passesWcagAA(LIGHT_TOKENS.ink, LIGHT_TOKENS.blue, 'normal')).toBe(false)
    // Paper (#F4F0E6) on Yellow (#FFD600), Green (#00E676), Red (#FF3B30) all fail 4.5:1
    expect(passesWcagAA(LIGHT_TOKENS.paper, LIGHT_TOKENS.yellow, 'normal')).toBe(false)
    expect(passesWcagAA(LIGHT_TOKENS.paper, LIGHT_TOKENS.green, 'normal')).toBe(false)
    expect(passesWcagAA(LIGHT_TOKENS.paper, LIGHT_TOKENS.red, 'normal')).toBe(false)
  })

  it('keeps CSS custom properties in globals.css synchronized with design-tokens.ts', () => {
    const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf-8')

    function getCssVar(block: string, varName: string): string | undefined {
      const match = block.match(new RegExp(`${varName}:\\s*(#[0-9a-fA-F]{6})`))
      return match?.[1]?.toUpperCase()
    }

    // Verify light root block contains expected hex values
    const lightBlock = css.split('.dark {')[0] ?? ''
    expect(getCssVar(lightBlock, '--color-paper')).toBe(LIGHT_TOKENS.paper.toUpperCase())
    expect(getCssVar(lightBlock, '--color-ink')).toBe(LIGHT_TOKENS.ink.toUpperCase())
    expect(getCssVar(lightBlock, '--color-pencil')).toBe(LIGHT_TOKENS.pencil.toUpperCase())
    expect(getCssVar(lightBlock, '--color-border')).toBe(LIGHT_TOKENS.border.toUpperCase())
    expect(getCssVar(lightBlock, '--color-band')).toBe(LIGHT_TOKENS.band.toUpperCase())
    expect(getCssVar(lightBlock, '--color-on-band')).toBe(LIGHT_TOKENS.onBand.toUpperCase())
    expect(getCssVar(lightBlock, '--color-yellow')).toBe(LIGHT_TOKENS.yellow.toUpperCase())
    expect(getCssVar(lightBlock, '--color-blue')).toBe(LIGHT_TOKENS.blue.toUpperCase())
    expect(getCssVar(lightBlock, '--color-green')).toBe(LIGHT_TOKENS.green.toUpperCase())
    expect(getCssVar(lightBlock, '--color-red')).toBe(LIGHT_TOKENS.red.toUpperCase())
    expect(getCssVar(lightBlock, '--color-on-yellow')).toBe(LIGHT_TOKENS.onYellow.toUpperCase())
    expect(getCssVar(lightBlock, '--color-on-blue')).toBe(LIGHT_TOKENS.onBlue.toUpperCase())
    expect(getCssVar(lightBlock, '--color-on-green')).toBe(LIGHT_TOKENS.onGreen.toUpperCase())
    expect(getCssVar(lightBlock, '--color-on-red')).toBe(LIGHT_TOKENS.onRed.toUpperCase())

    // Verify .dark block uses chalkboard palette
    const darkBlock = css.match(/\.dark\s*\{[\s\S]*?\}/)?.[0] ?? ''
    expect(getCssVar(darkBlock, '--color-paper')).toBe(DARK_TOKENS.paper.toUpperCase())
    expect(getCssVar(darkBlock, '--color-ink')).toBe(DARK_TOKENS.ink.toUpperCase())
    expect(getCssVar(darkBlock, '--color-pencil')).toBe(DARK_TOKENS.pencil.toUpperCase())
    expect(getCssVar(darkBlock, '--color-border')).toBe(DARK_TOKENS.border.toUpperCase())
    expect(getCssVar(darkBlock, '--color-blue')).toBe(DARK_TOKENS.blue.toUpperCase())
    expect(getCssVar(darkBlock, '--color-green')).toBe(DARK_TOKENS.green.toUpperCase())
    expect(getCssVar(darkBlock, '--color-red')).toBe(DARK_TOKENS.red.toUpperCase())
  })

  it('forbids banned anti-patterns and theme-unsafe accent text in TSX', () => {
    const files = [
      ...collectTsxFiles(join(process.cwd(), 'src/components')),
      ...collectTsxFiles(join(process.cwd(), 'src/app')),
    ]

    const bannedPatterns: Array<{ name: string; regex: RegExp }> = [
      {
        name: 'generic rounded corners',
        regex: /\brounded-(?!none\b|wobbly\b|wobbly-sm\b|wobbly-lg\b|full\b)[a-z0-9[\]-]+/,
      },
      { name: 'soft Tailwind shadows', regex: /\bshadow-(sm|md|lg|xl|2xl|inner)\b/ },
      { name: 'gradient utility', regex: /\bbg-gradient-/ },
      { name: 'glassmorphism blur', regex: /\bbackdrop-blur/ },
      { name: 'gray text or borders', regex: /\b(text|border|bg)-gray-/ },
    ]

    for (const file of files) {
      const content = readFileSync(file, 'utf-8')
      for (const { name, regex } of bannedPatterns) {
        expect(content, `${file} contains banned ${name}`).not.toMatch(regex)
      }

      // Ensure fixed accent surfaces never pair directly with theme-inverting text-ink or text-paper
      expect(content, `${file} pairs bg-yellow with text-ink/paper`).not.toMatch(
        /bg-yellow[^'"`]*\btext-(ink|paper)\b|\btext-(ink|paper)\b[^'"`]*bg-yellow/
      )
      expect(content, `${file} pairs bg-blue with text-ink/paper`).not.toMatch(
        /bg-blue[^'"`]*\btext-(ink|paper)\b|\btext-(ink|paper)\b[^'"`]*bg-blue/
      )
      expect(content, `${file} pairs bg-green with text-ink/paper`).not.toMatch(
        /bg-green[^'"`]*\btext-(ink|paper)\b|\btext-(ink|paper)\b[^'"`]*bg-green/
      )
      expect(content, `${file} pairs bg-red with text-ink/paper`).not.toMatch(
        /bg-red[^'"`]*\btext-(ink|paper)\b|\btext-(ink|paper)\b[^'"`]*bg-red/
      )
    }
  })
})
