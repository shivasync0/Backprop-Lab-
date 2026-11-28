import type { Config } from 'tailwindcss'

// Neo-brutalist design — full token set arrives in STYLE.md.
// Pre-enforcing the two constraints already locked in CLAUDE.md:
//   • no border-radius (override removes all built-in values)
//   • no soft box-shadows (only hard offset shadows allowed)
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    // Replace (not extend) borderRadius — every value is 0
    borderRadius: {
      DEFAULT: '0px',
      none: '0px',
    },
    // Replace box-shadow with hard offset shadows only (no blur)
    boxShadow: {
      DEFAULT: '2px 2px 0px 0px #000000',
      sm: '1px 1px 0px 0px #000000',
      md: '3px 3px 0px 0px #000000',
      lg: '4px 4px 0px 0px #000000',
      xl: '6px 6px 0px 0px #000000',
      none: 'none',
    },
    extend: {
      // Typography, colours, spacing tokens — defined in STYLE.md
    },
  },
  plugins: [],
}

export default config
