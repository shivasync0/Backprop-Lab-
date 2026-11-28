import Link from 'next/link'
import { Card, Tag } from '@/components/ui'

export default function HomePage() {
  return (
    <main id="main" className="min-h-screen bg-paper px-4 py-8 text-ink sm:px-8 lg:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-4 border-b-3 border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Tag variant="read">LLM + RL MATH</Tag>
            <Tag variant="practiced">SPACED REPETITION</Tag>
            <Tag variant="mastered">PYODIDE IN-BROWSER</Tag>
          </div>
          <h1 className="font-heading text-display font-bold uppercase tracking-heading text-ink">
            BACKPROP LAB
          </h1>
          <p className="max-w-prose font-serif text-prose text-ink">
            Interactive math reference for engineers building LLMs and reinforcement-learning agents
            — with per-formula learning state, spaced-repetition review, and streaks.
          </p>
        </header>

        <Card>
          <p className="font-mono text-label font-bold uppercase text-ink">DESIGN SYSTEM READY</p>
          <p className="mt-2 max-w-prose font-serif text-prose text-ink">
            Inspect every neo-brutalist token, typography scale, and interactive component in both
            light and dark themes across 360px mobile and desktop widths.
          </p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link
              href="/design"
              className="transition-interact focus-ring inline-flex items-center justify-center rounded-none border-3 border-border bg-yellow px-5 py-2.5 font-heading text-base font-bold uppercase tracking-heading text-on-yellow shadow-hard hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm active:translate-x-[6px] active:translate-y-[6px] active:shadow-none"
            >
              VIEW DESIGN SYSTEM →
            </Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
