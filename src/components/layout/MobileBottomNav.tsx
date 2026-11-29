'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const MOBILE_TABS = [
  { href: '/learn', label: 'LEARN' },
  { href: '/review', label: 'REVIEW' },
  { href: '/dashboard', label: 'DASHBOARD' },
  { href: '/settings', label: 'PROFILE' },
]

/**
 * Fixed 4-item mobile bottom tab bar (44px+ tap targets, hidden on md+).
 */
export function MobileBottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Mobile navigation"
      data-testid="mobile-bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-paper px-2 py-1.5 shadow-hard md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {MOBILE_TABS.map((item) => {
          const isActive =
            pathname === item.href || (item.href !== '/' && pathname?.startsWith(`${item.href}/`))
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  'focus-ring flex min-h-[44px] min-w-[44px] items-center justify-center rounded-wobbly-sm border-2 font-hand text-label font-bold',
                  isActive
                    ? 'border-border bg-yellow text-on-yellow shadow-hard-sm'
                    : 'border-transparent bg-paper text-ink hover:border-border'
                )}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
