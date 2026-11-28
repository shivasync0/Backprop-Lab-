import type { Config } from 'tailwindcss'

// Neo-brutalist design system — see STYLE.md for full specification.
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    // ── Override (not extend) — eliminates Tailwind defaults ──────────
    borderRadius: {
      DEFAULT: '0px',
      none: '0px',
    },
    // Hard offset shadows only. References CSS var so colour inverts in dark mode.
    boxShadow: {
      DEFAULT: '6px 6px 0 var(--color-border)',
      hard: '6px 6px 0 var(--color-border)',
      'hard-sm': '3px 3px 0 var(--color-border)',
      none: 'none',
    },
    // ── Extend ────────────────────────────────────────────────────────
    extend: {
      colors: {
        // Surface tokens — resolve to CSS vars so dark mode works automatically
        paper: 'var(--color-paper)',
        ink: 'var(--color-ink)',
        border: 'var(--color-border)',
        band: 'var(--color-band)',
        'on-band': 'var(--color-on-band)',
        // Accent palette — fixed hex (same in light and dark)
        yellow: '#FFD600', // read
        blue: '#3D5AFE', // practiced / focus
        green: '#00E676', // mastered
        red: '#FF3B30', // review overdue / danger
        // Accessible foreground tokens for fixed accent backgrounds
        'on-yellow': 'var(--color-on-yellow)',
        'on-blue': 'var(--color-on-blue)',
        'on-green': 'var(--color-on-green)',
        'on-red': 'var(--color-on-red)',
      },
      fontFamily: {
        heading: ['var(--font-space-grotesk)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
        serif: ['var(--font-source-serif)', 'Georgia', 'serif'],
      },
      fontSize: {
        display: ['clamp(2.5rem,6vw + 1rem,7rem)', { lineHeight: '1', letterSpacing: '-0.04em' }],
        h1: ['clamp(1.75rem,4vw + 0.75rem,4rem)', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
        h2: ['clamp(1.5rem,3vw + 0.5rem,3rem)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        h3: ['clamp(1.25rem,2vw + 0.5rem,2rem)', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        label: ['0.75rem', { lineHeight: '1.3', letterSpacing: '0.08em' }],
        prose: ['1.125rem', { lineHeight: '1.65' }],
      },
      letterSpacing: {
        heading: '-0.04em',
        label: '0.08em',
      },
      maxWidth: {
        prose: '68ch',
      },
      // 3px border width — the design system standard
      borderWidth: {
        3: '3px',
        4: '4px',
      },
    },
  },
  plugins: [],
}

export default config
