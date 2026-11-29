import type { Metadata } from 'next'
import { Space_Grotesk, JetBrains_Mono, Source_Serif_4 } from 'next/font/google'
import 'katex/dist/katex.min.css'
import { BadgeToastHost, FirstVisitNotice, TopBar } from '@/components/layout'
import './globals.css'

/* ─── Fonts via next/font (self-hosted, display: swap) ──────────────── */

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: ['400', '500', '700'],
})

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  display: 'swap',
  weight: ['400', '600'],
  style: ['normal', 'italic'],
})

export const metadata: Metadata = {
  title: {
    default: 'Backprop Lab',
    template: '%s | Backprop Lab',
  },
  description:
    'Interactive math reference for engineers building LLMs and RL agents — with per-formula learning tracking, spaced repetition, and streaks.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} ${sourceSerif4.variable}`}
      >
        {/* Skip-to-content (WCAG 2.4.1) */}
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <TopBar />
        <FirstVisitNotice />
        {children}
        <BadgeToastHost />
      </body>
    </html>
  )
}
