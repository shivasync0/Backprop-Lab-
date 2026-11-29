/**
 * Design system colour tokens and WCAG 2.1 contrast calculation utilities.
 * Single source of truth used by both the /design showcase and automated contrast tests.
 */

export const LIGHT_TOKENS = {
  paper: '#FBF7EE',
  ink: '#1F2A44',
  pencil: '#5B6475',
  border: '#1F2A44',
  band: '#1F2A44',
  onBand: '#FBF7EE',
  yellow: '#FFE066',
  blue: '#2F6FED',
  green: '#1FA463',
  red: '#E5484D',
  onYellow: '#1F2A44',
  onBlue: '#FFFFFF',
  onGreen: '#0D1526',
  onRed: '#0D1526',
} as const

export const DARK_TOKENS = {
  paper: '#1B2230',
  ink: '#F2EFE6',
  pencil: '#A9B4C7',
  border: '#E8E3D5',
  band: '#121824',
  onBand: '#F2EFE6',
  yellow: '#FFE066',
  blue: '#5C93FF',
  green: '#2ECC7A',
  red: '#FF6B6E',
  onYellow: '#1B2230',
  onBlue: '#0D1526',
  onGreen: '#0D1526',
  onRed: '#0D1526',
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
      id: `${theme}-pencil-on-paper`,
      theme,
      usage: 'Margin notes, secondary captions, metadata',
      foregroundName: 'pencil',
      foreground: tokens.pencil,
      backgroundName: 'paper',
      background: tokens.paper,
      minRatio: 4.5,
    },
    {
      id: `${theme}-paper-on-ink`,
      theme,
      usage: 'Inactive index tabs, inverted blocks',
      foregroundName: 'paper',
      foreground: tokens.paper,
      backgroundName: 'ink',
      background: tokens.ink,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-yellow`,
      theme,
      usage: 'Primary buttons, Read state tags, warning sticky notes, skip-link',
      foregroundName: 'on-yellow',
      foreground: tokens.onYellow,
      backgroundName: 'yellow',
      background: tokens.yellow,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-blue`,
      theme,
      usage: 'Practiced state tags, info sticky notes',
      foregroundName: 'on-blue',
      foreground: tokens.onBlue,
      backgroundName: 'blue',
      background: tokens.blue,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-green`,
      theme,
      usage: 'Mastered state tags, success sticky notes',
      foregroundName: 'on-green',
      foreground: tokens.onGreen,
      backgroundName: 'green',
      background: tokens.green,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-red`,
      theme,
      usage: 'Danger buttons, Overdue tags, error sticky notes & badges',
      foregroundName: 'on-red',
      foreground: tokens.onRed,
      backgroundName: 'red',
      background: tokens.red,
      minRatio: 4.5,
    },
    {
      id: `${theme}-on-band`,
      theme,
      usage: 'Top bar wordmark & nav links',
      foregroundName: 'on-band',
      foreground: tokens.onBand,
      backgroundName: 'band',
      background: tokens.band,
      minRatio: 4.5,
    },
    {
      id: `${theme}-border-on-paper`,
      theme,
      usage: '2px pen-ink borders and sketch shadows (WCAG 1.4.11)',
      foregroundName: 'border',
      foreground: tokens.border,
      backgroundName: 'paper',
      background: tokens.paper,
      minRatio: 3.0,
    },
    {
      id: `${theme}-focus-ring-on-paper`,
      theme,
      usage: '3px solid pen-blue focus outline offset 2px (WCAG 1.4.11)',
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
