import Link from 'next/link'
import { SupportLink } from '@/components/ui/SupportLink'
import { ReadableModeToggle } from './ReadableModeToggle'

export function SiteFooter() {
  return (
    <footer
      data-testid="site-footer"
      className="border-t-2 border-border bg-paper text-ink"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-12 items-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <p className="col-span-12 font-hand text-label font-bold text-pencil lg:col-span-5">
          BACKPROP LAB {'//'} SERVER-GRADED MASTERY {'//'} ZERO TRACKERS
        </p>
        <nav
          aria-label="Footer links"
          className="col-span-12 flex flex-wrap items-center gap-3 lg:col-span-7 lg:justify-end"
        >
          <Link
            href="/changelog"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
          >
            CHANGELOG
          </Link>
          <Link
            href="/feedback"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
          >
            FEEDBACK
          </Link>
          <Link
            href="/privacy"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
          >
            PRIVACY
          </Link>
          <Link
            href="/terms"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
          >
            TERMS
          </Link>
          <SupportLink variant="footer" placement="footer" />
          <Link
            href="/design"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand text-label font-bold text-ink underline underline-offset-4"
          >
            /DESIGN
          </Link>
          <ReadableModeToggle compact />
        </nav>
      </div>
    </footer>
  )
}
