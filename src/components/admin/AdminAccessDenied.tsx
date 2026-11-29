import Link from 'next/link'

export interface AdminAccessDeniedProps {
  status: 401 | 403
  reason: 'unauthenticated' | 'forbidden'
}

/**
 * Server-rendered brutalist access gate shown when the request is not signed in
 * as an email listed in ADMIN_EMAILS. Exposes zero admin metrics or allowlist contents.
 */
export function AdminAccessDenied({ status, reason }: AdminAccessDeniedProps) {
  return (
    <main id="main" className="min-h-screen bg-paper px-4 py-12 text-ink sm:px-6 lg:px-8">
      <div
        data-testid="admin-access-denied"
        className="mx-auto max-w-2xl rounded-none border-3 border-border bg-paper p-6 shadow-hard sm:p-8"
      >
        <div className="mb-4 inline-block rounded-none border-3 border-border bg-red px-3 py-1 font-mono text-label font-bold uppercase text-on-red">
          HTTP {status} {'//'}{' '}
          {reason === 'unauthenticated' ? 'AUTHENTICATION REQUIRED' : 'FORBIDDEN'}
        </div>

        <h1 className="font-heading text-h1 font-bold uppercase tracking-heading text-ink">
          ADMIN ACCESS RESTRICTED
        </h1>

        <p className="mt-4 max-w-prose font-serif text-prose text-ink">
          {reason === 'unauthenticated'
            ? 'This operator console requires a verified account whose email address is configured in ADMIN_EMAILS on the server.'
            : 'Your active account does not match an email in the server-side ADMIN_EMAILS allowlist.'}
        </p>

        <div className="mt-6 flex flex-wrap gap-3 border-t-3 border-border pt-6">
          <Link
            href="/dashboard"
            className="transition-interact focus-ring inline-flex items-center rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
          >
            BACK TO DASHBOARD →
          </Link>
          <Link
            href="/"
            className="focus-ring inline-flex items-center rounded-none border-3 border-border bg-paper px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-ink"
          >
            HOME
          </Link>
        </div>
      </div>
    </main>
  )
}
