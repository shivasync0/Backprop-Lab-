import Link from 'next/link'
import { AccountMenu } from '@/components/auth'
import { NavReviewLink } from './NavReviewLink'

/**
 * Sticky single-black-band top bar featuring the stamped BACKPROP LAB wordmark,
 * compact uppercase navigation links (including due review badge), and account/guest controls.
 * Stays single-row from 360px upward.
 */
export function TopBar() {
  return (
    <header
      data-testid="top-bar"
      className="sticky top-0 z-40 w-full border-b-3 border-border bg-band text-on-band"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Backprop Lab home"
          className="transition-interact focus-ring inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-none border-3 border-on-band bg-band px-1.5 py-1 font-heading text-xs font-bold uppercase tracking-heading text-on-band shadow-[3px_3px_0_#FFD600] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none sm:gap-2 sm:px-2.5 sm:text-base"
        >
          <span
            aria-hidden="true"
            className="inline-block bg-yellow px-1.5 py-0.5 font-mono text-label font-bold text-on-yellow"
          >
            ∇
          </span>
          <span>BACKPROP LAB</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-5">
          <Link
            href="/learn"
            className="focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1 font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline"
          >
            LEARN
          </Link>
          <Link
            href="/dashboard"
            className="focus-ring hidden font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline md:inline"
          >
            DASHBOARD
          </Link>
          <NavReviewLink />
          <Link
            href="/design"
            className="focus-ring hidden font-mono text-label font-bold uppercase text-on-band underline-offset-4 hover:underline sm:inline"
          >
            DESIGN
          </Link>
          <AccountMenu />
        </nav>
      </div>
    </header>
  )
}
