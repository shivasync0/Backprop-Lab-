/**
 * Design system colour tokens and WCAG 2.1 contrast calculation utilities.
 * Single source of truth used by both the /design showcase and automated contrast tests.
 */

export const LIGHT_TOKENS = {
  paper: '#F4F0E6',
  ink: '#000000',
  border: '#000000',
  band: '#000000',
  onBand: '#F4F0E6',
  yellow: '#FFD600',
  blue: '#3D5AFE',
  green: '#00E676',
  red: '#FF3B30',
  onYellow: '#000000',
  onBlue: '#F4F0E6',
  onGreen: '#000000',
  onRed: '#000000',
} as const

export const DARK_TOKENS = {
  paper: '#000000',
  ink: '#F4F0E6',
  border: '#FFFFFF',
  band: '#000000',
  onBand: '#F4F0E6',
  yellow: '#FFD600',
  blue: '#3D5AFE',
  green: '#00E676',
  red: '#FF3B30',
  onYellow: '#000000',
  onBlue: '#F4F0E6',
  onGreen: '#000000',
  onRed: '#000000',
} as const

export type ThemeTokens = typeof LIGHT_TOKENS | typeof DARK_TOKENS

export interface ContrastPair {
  id: string
  theme: 'light' | 'dark'
  usage: string
  foregroundName: string
  foreground: string
  backgroundName: string
  background: string
  minRatio: number
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: ${hex}`)
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  return [r, g, b]
}

function linearizeChannel(channel: number): number {
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)
}

/**
 * Computes WCAG 2.1 relative luminance for a 6-digit hex color (range 0..1).
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex)
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b)
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (range 1..21).
 */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex)
  const l2 = relativeLuminance(backgroundHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Returns true if the foreground/background pair meets WCAG AA normal text (4.5:1)
 * or large/UI text (3.0:1).
 */
export function passesWcagAA(
  foregroundHex: string,
  backgroundHex: string,
  level: 'normal' | 'large-or-ui' = 'normal'
): boolean {
  const threshold = level === 'normal' ? 4.5 : 3.0
  return contrastRatio(foregroundHex, backgroundHex) >= threshold
}

function buildThemePairs(theme: 'light' | 'dark', tokens: ThemeTokens): ContrastPair[] {
  return [
    {
      id: `${theme}-ink-on-paper`,
      theme,
      usage: 'Body prose, headings, secondary buttons, active tabs, inputs',
      foregroundName: 'ink',
      foreground: tokens.ink,
      backgroundName: 'paper',
      background: tokens.paper,
      minRatio: 4.5,
    },
    {
      id: `${theme}-paper-on-ink`,
      theme,
      usage: 'Inactive folder tabs, inverted blocks',
      foregroundName: 'paper',
      foreground: tokens.paper,
      backgroundName: 'ink',
      background: tokens.ink,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-yellow`,
      theme,
      usage: 'Primary buttons, Read state tags, warning toasts, skip-link',
      foregroundName: 'on-yellow',
      foreground: tokens.onYellow,
      backgroundName: 'yellow',
      background: tokens.yellow,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-blue`,
      theme,
      usage: 'Practiced state tags, info toasts',
      foregroundName: 'on-blue',
      foreground: tokens.onBlue,
      backgroundName: 'blue',
      background: tokens.blue,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-green`,
      theme,
      usage: 'Mastered state tags, success toasts',
      foregroundName: 'on-green',
      foreground: tokens.onGreen,
      backgroundName: 'green',
      background: tokens.green,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-red`,
      theme,
      usage: 'Danger buttons, Overdue tags, error toasts & badges',
      foregroundName: 'on-red',
      foreground: tokens.onRed,
      backgroundName: 'red',
      background: tokens.red,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-band`,
      theme,
      usage: 'Sticky black top bar wordmark & nav links',
      foregroundName: 'on-band',
      foreground: tokens.onBand,
      backgroundName: 'band',
      background: tokens.band,
      minRatio: 4.5,
    },
    {
      id: `${theme}-border-on-paper`,
      theme,
      usage: '3px solid borders and hard offset shadows (WCAG 1.4.11)',
      foregroundName: 'border',
      foreground: tokens.border,
      backgroundName: 'paper',
      background: tokens.paper,
      minRatio: 3.0,
    },
    {
      id: `${theme}-focus-ring-on-paper`,
      theme,
      usage: '4px solid blue focus outline offset 2px (WCAG 1.4.11)',
      foregroundName: 'blue',
      foreground: tokens.blue,
      backgroundName: 'paper',
      background: tokens.paper,
      minRatio: 3.0,
    },
  ]
}

export const ALL_CONTRAST_PAIRS: ContrastPair[] = [
  ...buildThemePairs('light', LIGHT_TOKENS),
  ...buildThemePairs('dark', DARK_TOKENS),
]
