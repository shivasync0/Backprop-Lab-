import type { Metadata } from 'next'
import Link from 'next/link'
import { AdminAccessDenied, AdminAnalyticsDashboard } from '@/components/admin'
import { loadAdminAnalytics } from '@/lib/server/admin-analytics-service'
import { getUser } from '@/lib/server/auth'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Analytics',
  robots: {
    index: false,
    follow: false,
  },
}

interface AdminPageProps {
  searchParams?: {
    from?: string
    to?: string
    preset?: string
  }
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  let result
  try {
    result = await loadAdminAnalytics(
      {
        from: searchParams?.from ?? null,
        to: searchParams?.to ?? null,
        preset: searchParams?.preset ?? null,
      },
      {
        resolveUser: getUser,
        getAdminClient: () => createSupabaseAdminClient(),
      }
    )
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'METRICS FAILED TO LOAD. CHECK ADMIN ENV CONFIG AND RELOAD /ADMIN.'
    return (
      <main id="main" className="min-h-screen bg-paper px-4 py-12 text-ink sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-none border-3 border-border bg-paper p-6 shadow-hard">
          <div className="mb-3 inline-block rounded-none border-3 border-border bg-red px-2.5 py-1 font-mono text-label font-bold uppercase text-on-red">
            ADMIN ERROR
          </div>
          <h1 className="font-heading text-h2 font-bold uppercase text-ink">
            TELEMETRY NOT INITIALIZED
          </h1>
          <p className="mt-3 font-serif text-prose text-ink">{message}</p>
          <Link
            href="/dashboard"
            className="focus-ring mt-5 inline-block rounded-none border-3 border-border bg-yellow px-4 py-2 font-mono text-label font-bold uppercase text-on-yellow"
          >
            RETURN TO DASHBOARD →
          </Link>
        </div>
      </main>
    )
  }

  if (!result.ok) {
    if (result.reason === 'unauthenticated' || result.reason === 'forbidden') {
      return <AdminAccessDenied status={result.status as 401 | 403} reason={result.reason} />
    }

    return (
      <main id="main" className="min-h-screen bg-paper px-4 py-12 text-ink sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-none border-3 border-border bg-paper p-6 shadow-hard">
          <div className="mb-3 inline-block rounded-none border-3 border-border bg-red px-2.5 py-1 font-mono text-label font-bold uppercase text-on-red">
            HTTP {result.status} {'//'} QUERY ERROR
          </div>
          <h1 className="font-heading text-h2 font-bold uppercase text-ink">
            METRICS QUERY FAILED
          </h1>
          <p className="mt-3 font-serif text-prose text-ink">{result.error}</p>
          <Link
            href="/admin"
            className="focus-ring mt-5 inline-block rounded-none border-3 border-border bg-yellow px-4 py-2 font-mono text-label font-bold uppercase text-on-yellow"
          >
            RESET FILTER RANGE →
          </Link>
        </div>
      </main>
    )
  }

  return <AdminAnalyticsDashboard initialSnapshot={result.snapshot} />
}
