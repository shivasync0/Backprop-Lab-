import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types'

const PROTECTED_PREFIXES = ['/dashboard', '/review', '/analytics', '/settings', '/admin']
const NO_STORE_PREFIXES = ['/auth', '/api', ...PROTECTED_PREFIXES]

function hasValidSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return false
  if (url.includes('your-project-ref') || anonKey.includes('your-anon-key')) return false
  return /^https?:\/\//.test(url)
}

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function shouldDisableCaching(pathname: string): boolean {
  if (pathname === '/api/community-stats' || pathname === '/api/community-live') {
    return false
  }
  return NO_STORE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function applySecurityHeaders(response: NextResponse, pathname: string): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  if (shouldDisableCaching(pathname)) {
    response.headers.set('Cache-Control', 'no-store, private, max-age=0')
    response.headers.set('Pragma', 'no-cache')
  }
  return response
}

/**
 * Normalizes OAuth PKCE callbacks that land on the Site URL (e.g. `/?code=...`)
 * by forwarding them to `/auth/callback` before any page renders.
 */
export function buildOAuthFallbackRedirect(request: NextRequest): NextResponse | null {
  const { pathname, searchParams } = request.nextUrl
  if (pathname === '/auth/callback') return null

  const hasCode = searchParams.has('code')
  const hasOAuthError = searchParams.has('error') && searchParams.has('error_description')
  if (!hasCode && !hasOAuthError) return null

  const callbackUrl = request.nextUrl.clone()
  callbackUrl.pathname = '/auth/callback'
  if (!callbackUrl.searchParams.has('next') && pathname !== '/') {
    callbackUrl.searchParams.set('next', pathname)
  }

  const redirectResponse = NextResponse.redirect(callbackUrl)
  return applySecurityHeaders(redirectResponse, '/auth/callback')
}

/**
 * Refreshes the Supabase Auth session via @supabase/ssr cookies and protects private routes.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const oauthRedirect = buildOAuthFallbackRedirect(request)
  if (oauthRedirect) {
    return oauthRedirect
  }

  let response = NextResponse.next({ request })

  if (!hasValidSupabaseEnv()) {
    return applySecurityHeaders(response, request.nextUrl.pathname)
  }

  const isHttps =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https'
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, {
              ...options,
              sameSite: options?.sameSite ?? 'lax',
              path: options?.path ?? '/',
              secure: isHttps ? true : options?.secure,
            })
          })
        },
      },
    }
  )

  // Always call getUser() to revalidate and refresh expired tokens cleanly.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (isProtectedRoute(request.nextUrl.pathname) && !user) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/'
    redirectUrl.searchParams.set('auth', 'required')
    redirectUrl.searchParams.set('next', request.nextUrl.pathname)
    return applySecurityHeaders(NextResponse.redirect(redirectUrl), request.nextUrl.pathname)
  }

  return applySecurityHeaders(response, request.nextUrl.pathname)
}

export async function middleware(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
