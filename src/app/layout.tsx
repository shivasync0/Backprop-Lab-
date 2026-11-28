import type { Metadata } from 'next'
import './globals.css'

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
      <body>{children}</body>
    </html>
  )
}
