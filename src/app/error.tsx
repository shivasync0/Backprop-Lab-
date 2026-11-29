'use client'

import Link from 'next/link'
import { DoodleLightbulb } from '@/components/drawing'
import { Button, Card, Tag } from '@/components/ui'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main id="main" className="min-h-[75vh] px-4 py-12 text-ink">
      <div className="mx-auto max-w-2xl">
        <Card taped padding="lg" className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <Tag variant="overdue">500 // PAGE ERROR</Tag>
            <DoodleLightbulb />
          </div>
          <h1 className="font-display text-h1 text-ink">INK SMUDGE ON THIS PAGE</h1>
          <p className="max-w-prose font-serif text-prose text-ink">
            Something failed while rendering this page. Retry once, or jump back to the home
            notebook.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={reset}>
              TRY AGAIN
            </Button>
            <Link
              href="/"
              className="focus-ring inline-flex min-h-[44px] items-center font-hand text-base font-bold text-ink underline underline-offset-4"
            >
              BACK HOME →
            </Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
