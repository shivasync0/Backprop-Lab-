import type { Metadata } from 'next'
import localFont from 'next/font/local'
import {
  BadgeToastHost,
  FirstVisitNotice,
  MobileBottomNav,
  SiteFooter,
  TopBar,
} from '@/components/layout'
import './globals.css'

/* ─── Fonts via next/font/local (self-hosted, display: swap) ─────────────── */

const caveatBrush = localFont({
  src: './fonts/caveat-brush-400.woff2',
  variable: '--font-display',
  display: 'swap',
  weight: '400',
})

const patrickHand = localFont({
  src: './fonts/patrick-hand-400.woff2',
  variable: '--font-hand',
  display: 'swap',
  weight: '400',
})

const sourceSerif4 = localFont({
  src: [
    { path: './fonts/source-serif-4-400.woff2', weight: '400 600', style: 'normal' },
    { path: './fonts/source-serif-4-400-italic.woff2', weight: '400 600', style: 'italic' },
  ],
  variable: '--font-source-serif',
  display: 'swap',
})

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-400.woff2',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: '400 700',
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
      </body>
    </html>
  )
}
