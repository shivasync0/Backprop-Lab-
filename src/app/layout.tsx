import type { Metadata } from 'next'
import { Caveat_Brush, Patrick_Hand, JetBrains_Mono, Source_Serif_4 } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import {
  BadgeToastHost,
  FirstVisitNotice,
  MobileBottomNav,
  SiteFooter,
  TopBar,
} from '@/components/layout'
import './globals.css'

/* ─── Fonts via next/font (self-hosted, display: swap, subsetting) ──────── */

const caveatBrush = Caveat_Brush({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: '400',
})

const patrickHand = Patrick_Hand({
  subsets: ['latin'],
  variable: '--font-hand',
  display: 'swap',
  weight: '400',
})

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  display: 'swap',
  weight: ['400', '600'],
  style: ['normal', 'italic'],
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: ['400', '500', '700'],
})

export const metadata: Metadata = {
  title: {
    default: 'Backprop Lab',
    template: '%s | Backprop Lab',
  },
  description:
    'Interactive ML and RL math study notebook. Read the equation, run NumPy in your browser, and prove mastery.',
}

const PREF_INIT_SCRIPT = `
try {
  if (localStorage.getItem('backprop:theme') === 'dark') {
    document.documentElement.classList.add('dark');
  }
  if (localStorage.getItem('backprop:readable-mode') === 'true') {
    document.documentElement.dataset.readable = 'true';
  }
} catch {}
`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${caveatBrush.variable} ${patrickHand.variable} ${sourceSerif4.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-paper pb-20 font-serif text-ink antialiased md:pb-0">
        <script dangerouslySetInnerHTML={{ __html: PREF_INIT_SCRIPT }} />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <TopBar />
        <FirstVisitNotice />
        <BadgeToastHost />
        {children}
        <SiteFooter />
        <MobileBottomNav />
        <Analytics />
      </body>
    </html>
  )
}
