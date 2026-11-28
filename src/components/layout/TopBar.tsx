import Link from 'next/link'

/**
 * Sticky single-black-band top bar featuring the stamped BACKPROP LAB wordmark
 * and compact uppercase navigation links. Stays single-row from 360px upward.
 */
export function TopBar() {
  return (
    <header
      data-testid="top-bar"
      className="sticky top-0 z-40 w-full border-b-3 border-border bg-band text-on-band"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Backprop Lab home"
          className="transition-interact focus-ring inline-flex shrink-0 items-center gap-2 rounded-none border-3 border-on-band bg-band px-2.5 py-1 font-heading text-sm font-bold uppercase tracking-heading text-on-band shadow-[3px_3px_0_#FFD600] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none sm:text-base"
        >
          <span
            aria-hidden="true"
            className="inline-block bg-yellow px-1.5 py-0.5 font-mono text-label font-bold text-on-yellow"
          >
            ∇
          </span>
          <span>BACKPROP LAB</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/#tracks"
            className="focus-ring font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline"
          >
            INDEX
          </Link>
          <Link
            href="/design"
            className="focus-ring font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline"
          >
            DESIGN
          </Link>
        </nav>
      </div>
    </header>
  )
}
