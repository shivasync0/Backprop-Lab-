import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/server/supabaseServer'
import { isExistingAccountError, safeRedirectPath } from '@/lib/auth-helpers'

/**
 * Handles Supabase OAuth / linkIdentity / magic-link PKCE callbacks.
 * Preserves anonymous user progress when linkIdentity rejects an already-existing account.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const nextPath = safeRedirectPath(searchParams.get('next'))
  const mode = searchParams.get('mode')
  const provider = searchParams.get('provider')

  const errorCode = searchParams.get('error_code') ?? searchParams.get('error')
  const errorDescription = searchParams.get('error_description')

  if (errorCode || errorDescription) {
    const redirectUrl = new URL(nextPath, origin)
    if (mode === 'link' || isExistingAccountError({ code: errorCode, message: errorDescription })) {
      redirectUrl.searchParams.set('auth_error', 'account_exists')
      if (provider === 'google' || provider === 'github') {
        redirectUrl.searchParams.set('provider', provider)
      }
    } else {
      redirectUrl.searchParams.set('auth_error', 'oauth_failed')
    }
    return NextResponse.redirect(redirectUrl)
  }

  function noStoreRedirect(url: URL): NextResponse {
    const res = NextResponse.redirect(url)
    res.headers.set('Cache-Control', 'no-store, private, max-age=0')
    res.headers.set('Pragma', 'no-cache')
    res.headers.set('X-Content-Type-Options', 'nosniff')
    return res
  }

  if (!code) {
    return noStoreRedirect(new URL(nextPath, origin))
  }

  const supabase = createSupabaseServerClient()
  if (!supabase) {
    const redirectUrl = new URL(nextPath, origin)
    redirectUrl.searchParams.set('auth_error', 'unconfigured')
    return noStoreRedirect(redirectUrl)
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    const redirectUrl = new URL(nextPath, origin)
    if (isExistingAccountError(error)) {
      redirectUrl.searchParams.set('auth_error', 'account_exists')
      if (provider === 'google' || provider === 'github') {
        redirectUrl.searchParams.set('provider', provider)
      }
    } else {
      redirectUrl.searchParams.set('auth_error', 'exchange_failed')
    }
    return noStoreRedirect(redirectUrl)
  }

  // Re-verify the exchanged session against Supabase Auth before redirecting.
  await supabase.auth.getUser()

  return noStoreRedirect(new URL(nextPath, origin))
}
