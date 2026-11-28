import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Route protection middleware.
 * Full auth enforcement (Supabase session refresh + JWT check)
 * will be added in F-10 (Authentication Flow).
 */
export function middleware(_request: NextRequest) {
  // TODO (F-10): refresh Supabase session, check auth for protected routes
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/review/:path*',
    '/analytics/:path*',
    '/card/:path*',
  ],
}
