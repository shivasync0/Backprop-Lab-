import Link from 'next/link'
import { DoodleSpiral } from '@/components/drawing'
import { Card, Tag } from '@/components/ui'

export default function NotFound() {
  return (
    <main id="main" className="min-h-[75vh] px-4 py-12 text-ink">
      <div className="mx-auto max-w-2xl">
        <Card taped padding="lg" className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <Tag variant="read">404 // MISSING PAGE</Tag>
            <DoodleSpiral />
          </div>
          <h1 className="font-display text-h1 text-ink">PAGE TORN OUT OF THE NOTEBOOK</h1>
          <p className="max-w-prose font-serif text-prose text-ink">
            That URL does not match any formula, section, or public study profile. Head back to the
            curriculum index and pick a live page.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/learn"
              className="transition-interact focus-ring inline-flex min-h-[44px] items-center justify-center rounded-wobbly-sm border-2 border-border bg-yellow px-5 py-2.5 font-hand text-lg font-bold text-on-yellow shadow-hard hover:rotate-1 hover:shadow-hard-sm"
            >
              BACK TO CURRICULUM →
            </Link>
            <Link
              href="/"
              className="focus-ring inline-flex min-h-[44px] items-center font-hand text-base font-bold text-ink underline underline-offset-4"
            >
              HOME
            </Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
