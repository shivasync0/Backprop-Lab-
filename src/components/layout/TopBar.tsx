import Link from 'next/link'
import { AccountMenu } from '@/components/auth'
import { SupportLink } from '@/components/ui'
import { CommunityPulse } from './CommunityPulse'
import { NavReviewLink } from './NavReviewLink'
import { ThemeToggle } from './ThemeToggle'
import { TopBarSearchButton } from './TopBarSearchButton'

export function TopBar() {
  return (
    <header
      data-testid="top-bar"
      className="sticky top-0 z-40 w-full border-b-2 border-border bg-band text-on-band"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Backprop Lab home"
          className="transition-interact focus-ring inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-wobbly-sm border-2 border-on-band bg-band px-2 py-1 font-display text-base text-on-band shadow-[2px_2px_0_#FFE066] hover:rotate-1 hover:shadow-none sm:gap-2 sm:px-2.5 sm:text-xl"
        >
          <span
            aria-hidden="true"
            className="inline-block rounded-wobbly-sm bg-yellow px-1.5 py-0.5 font-mono text-sm font-bold text-on-yellow"
          >
            ∇
          </span>
          <span>BACKPROP LAB</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-3">
          <Link
            href="/learn"
            className="focus-ring hidden min-h-[44px] min-w-[44px] items-center justify-center px-1.5 font-hand text-label font-bold text-on-band underline-offset-4 hover:underline sm:inline-flex"
          >
            LEARN
          </Link>
          <NavReviewLink />
          <Link
            href="/dashboard"
            className="focus-ring hidden min-h-[44px] min-w-[44px] items-center justify-center px-1.5 font-hand text-label font-bold text-on-band underline-offset-4 hover:underline md:inline-flex"
          >
            DASHBOARD
          </Link>
          <TopBarSearchButton />
          <CommunityPulse />
          <SupportLink variant="header" placement="header" className="hidden sm:inline-flex" />
          <ThemeToggle className="hidden sm:inline-flex" />
          <AccountMenu />
        </nav>
      </div>
    </header>
  )
}
