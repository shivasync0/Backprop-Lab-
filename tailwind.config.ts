import type { Config } from 'tailwindcss'

// Hand-drawn notebook design system — see STYLE.md & docs/DESIGN-BRIEF.md.
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    // Irregular hand-drawn radii (no generic pill/card radii)
    borderRadius: {
      none: '0px',
      wobbly: '255px 15px 225px 15px / 15px 225px 15px 255px',
      'wobbly-sm': '125px 12px 115px 12px / 12px 115px 12px 125px',
      'wobbly-lg': '320px 18px 280px 18px / 18px 280px 18px 320px',
      full: '9999px',
    },
    // Offset ink shadows
    boxShadow: {
      DEFAULT: '4px 4px 0 var(--color-border)',
      hard: '4px 4px 0 var(--color-border)',
      'hard-sm': '2px 2px 0 var(--color-border)',
      none: 'none',
    },
    extend: {
      colors: {
        paper: 'var(--color-paper)',
        ink: 'var(--color-ink)',
        pencil: 'var(--color-pencil)',
        border: 'var(--color-border)',
        band: 'var(--color-band)',
        'on-band': 'var(--color-on-band)',
        yellow: 'var(--color-yellow)',
        blue: 'var(--color-blue)',
        green: 'var(--color-green)',
        red: 'var(--color-red)',
        'on-yellow': 'var(--color-on-yellow)',
        'on-blue': 'var(--color-on-blue)',
        'on-green': 'var(--color-on-green)',
        'on-red': 'var(--color-on-red)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'cursive', 'sans-serif'],
        heading: ['var(--font-hand)', 'cursive', 'sans-serif'],
        hand: ['var(--font-hand)', 'cursive', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
        serif: ['var(--font-source-serif)', 'Georgia', 'serif'],
      },
      // Modular 1.25 type scale anchored at 16px / 18px prose
      fontSize: {
        display: [
          'clamp(2.44rem,5vw + 1rem,4.77rem)',
          { lineHeight: '1.02', letterSpacing: '0.01em' },
        ],
        h1: [
          'clamp(1.95rem,3.5vw + 0.75rem,3.05rem)',
          { lineHeight: '1.08', letterSpacing: '0.01em' },
        ],
        h2: ['clamp(1.56rem,2.5vw + 0.5rem,2.44rem)', { lineHeight: '1.15' }],
        h3: ['clamp(1.25rem,1.5vw + 0.5rem,1.56rem)', { lineHeight: '1.22' }],
        label: ['0.875rem', { lineHeight: '1.35', letterSpacing: '0.03em' }],
        prose: ['1.125rem', { lineHeight: '1.65' }],
      },
      letterSpacing: {
        heading: '0.01em',
        label: '0.03em',
      },
      maxWidth: {
        prose: '68ch',
      },
      borderWidth: {
        2: '2px',
        3: '3px',
        4: '4px',
      },
    },
  },
  plugins: [],
}

export default config
