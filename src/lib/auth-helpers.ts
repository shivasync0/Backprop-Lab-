import type { AuthError, User } from '@supabase/supabase-js'

export type OAuthProvider = 'google' | 'github'

export interface AuthClientLike {
  auth: {
    getUser: () => Promise<{ data: { user: User | null }; error: AuthError | null }>
    signInAnonymously: () => Promise<{ data: { user: User | null }; error: AuthError | null }>
    linkIdentity: (credentials: {
      provider: OAuthProvider
      options?: { redirectTo?: string }
    }) => Promise<{ data: unknown; error: AuthError | null }>
    signInWithOAuth: (credentials: {
      provider: OAuthProvider
      options?: { redirectTo?: string }
    }) => Promise<{ data: unknown; error: AuthError | null }>
    signOut: () => Promise<{ error: AuthError | null }>
  }
}

export type EnsureAnonymousResult =
  | { status: 'existing'; user: User }
  | { status: 'signed-in-anonymous'; user: User | null }
  | { status: 'skipped'; reason: 'no-client' | 'explicitly-signed-out' }
  | { status: 'error'; message: string }

export type UpgradeResult =
  | { ok: true; method: 'linkIdentity' | 'signInWithOAuth' }
  | {
      ok: false
      reason: 'account_exists' | 'no_client' | 'oauth_error'
      provider: OAuthProvider
      message: string
    }

const EXISTING_ACCOUNT_CODES = new Set([
  'identity_already_exists',
  'email_exists',
  'user_already_exists',
  'single_identity_not_deletable',
])

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  github: 'GitHub',
}

let pendingAnonymousSignIn: Promise<EnsureAnonymousResult> | null = null

/**
 * Resets the singleton anonymous sign-in promise (for deterministic tests).
 */
export function resetAnonymousSessionLock(): void {
  pendingAnonymousSignIn = null
}

/**
 * Validates and normalizes post-auth redirect paths to prevent open-redirect vulnerabilities.
 */
export function safeRedirectPath(rawPath: string | null | undefined, fallback = '/'): string {
  if (!rawPath) return fallback
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  return trimmed
}

/**
 * Returns true if a Supabase Auth error or OAuth callback error indicates an identity/account
 * already exists on a different user record.
 */
export function isExistingAccountError(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) return false
  if (error.code && EXISTING_ACCOUNT_CODES.has(error.code)) {
    return true
  }
  const msg = (error.message ?? '').toLowerCase()
  return (
    msg.includes('identity is already linked') ||
    msg.includes('already exists') ||
    msg.includes('already registered') ||
    msg.includes('already linked to another user') ||
    msg.includes('associated with another user')
  )
}

/**
 * Builds a clear, user-facing explanation when upgrading an anonymous session hits an existing account.
 */
export function formatExistingAccountMessage(provider?: OAuthProvider | string | null): string {
  const providerName =
    provider === 'google' || provider === 'github' ? PROVIDER_LABELS[provider] : 'that provider'

  return (
    `Account with ${providerName} already exists. Linking stopped so your current guest ` +
    `progress stays safe. Pick "KEEP GUEST PROGRESS" to keep studying here, or switch to the ` +
    `existing account below only if you want to leave this guest session behind.`
  )
}

/**
 * Builds the OAuth callback URL preserving the current page and linking mode.
 */
export function buildAuthCallbackUrl(
  origin: string,
  nextPath: string,
  mode: 'link' | 'signin',
  provider: OAuthProvider
): string {
  const safeNext = safeRedirectPath(nextPath)
  const url = new URL('/auth/callback', origin)
  url.searchParams.set('next', safeNext)
  url.searchParams.set('mode', mode)
  url.searchParams.set('provider', provider)
  return url.toString()
}

/**
 * Signs the visitor in anonymously on first visit if no user session exists yet.
 * Deduplicates concurrent calls (such as React StrictMode double-effects).
 */
export async function ensureAnonymousSession(
  client: AuthClientLike | null,
  options?: { explicitlySignedOut?: boolean }
): Promise<EnsureAnonymousResult> {
  if (!client) {
    return { status: 'skipped', reason: 'no-client' }
  }
  if (options?.explicitlySignedOut) {
    return { status: 'skipped', reason: 'explicitly-signed-out' }
  }
  if (pendingAnonymousSignIn) {
    return pendingAnonymousSignIn
  }

  pendingAnonymousSignIn = (async (): Promise<EnsureAnonymousResult> => {
    try {
      const { data: userData, error: userError } = await client.auth.getUser()
      if (!userError && userData.user) {
        return { status: 'existing', user: userData.user }
      }

      const { data: anonData, error: anonError } = await client.auth.signInAnonymously()
      if (anonError) {
        return { status: 'error', message: anonError.message }
      }

      return { status: 'signed-in-anonymous', user: anonData.user }
    } finally {
      pendingAnonymousSignIn = null
    }
  })()

  return pendingAnonymousSignIn
}

function isManualLinkingDisabledError(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const msg = (error.message ?? '').toLowerCase()
  const code = (error.code ?? '').toLowerCase()
  return (
    code === 'manual_linking_disabled' ||
    msg.includes('manual linking is disabled') ||
    msg.includes('manual_linking_disabled')
  )
}

/**
 * Upgrades an anonymous user to Google or GitHub using linkIdentity so all progress
 * tied to their user_id is preserved. Detects already-existing account conflicts clearly,
 * and falls back to standard OAuth sign-in if manual linking is disabled on the project.
 */
export async function upgradeAnonymousWithOAuth(
  client: AuthClientLike | null,
  provider: OAuthProvider,
  nextPath: string,
  origin: string
): Promise<UpgradeResult> {
  if (!client) {
    return {
      ok: false,
      reason: 'no_client',
      provider,
      message: 'AUTH NOT CONFIGURED ON THIS BUILD. SET SUPABASE ENV VARS OR STUDY LOCAL MDX PAGES.',
    }
  }

  const { data } = await client.auth.getUser()
  const currentUser = data.user

  // If the visitor currently holds an anonymous session, try linkIdentity first
  // so their user_id (progress, events, streaks, badges) is preserved.
  if (currentUser?.is_anonymous) {
    const redirectTo = buildAuthCallbackUrl(origin, nextPath, 'link', provider)
    const { error } = await client.auth.linkIdentity({
      provider,
      options: { redirectTo },
    })

    if (error) {
      if (isManualLinkingDisabledError(error)) {
        const signInRedirectTo = buildAuthCallbackUrl(origin, nextPath, 'signin', provider)
        const { error: oauthError } = await client.auth.signInWithOAuth({
          provider,
          options: { redirectTo: signInRedirectTo },
        })
        if (oauthError) {
          return {
            ok: false,
            reason: 'oauth_error',
            provider,
            message: oauthError.message,
          }
        }
        return { ok: true, method: 'signInWithOAuth' }
      }

      if (isExistingAccountError(error)) {
        return {
          ok: false,
          reason: 'account_exists',
          provider,
          message: formatExistingAccountMessage(provider),
        }
      }
      return {
        ok: false,
        reason: 'oauth_error',
        provider,
        message: error.message,
      }
    }

    return { ok: true, method: 'linkIdentity' }
  }

  // Otherwise (signed out or already non-anonymous), perform standard OAuth sign-in.
  const redirectTo = buildAuthCallbackUrl(origin, nextPath, 'signin', provider)
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  })

  if (error) {
    return {
      ok: false,
      reason: 'oauth_error',
      provider,
      message: error.message,
    }
  }

  return { ok: true, method: 'signInWithOAuth' }
}

/**
 * Explicitly switches to an existing OAuth account (after the user acknowledges
 * leaving an unlinked anonymous session behind).
 */
export async function signInToExistingOAuthAccount(
  client: AuthClientLike | null,
  provider: OAuthProvider,
  nextPath: string,
  origin: string
): Promise<UpgradeResult> {
  if (!client) {
    return {
      ok: false,
      reason: 'no_client',
      provider,
      message: 'AUTH NOT CONFIGURED ON THIS BUILD. SET SUPABASE ENV VARS OR STUDY LOCAL MDX PAGES.',
    }
  }

  const redirectTo = buildAuthCallbackUrl(origin, nextPath, 'signin', provider)
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  })

  if (error) {
    return {
      ok: false,
      reason: 'oauth_error',
      provider,
      message: error.message,
    }
  }

  return { ok: true, method: 'signInWithOAuth' }
}

/**
 * Signs the user out cleanly and invokes an optional persistence callback for guest-reset guard.
 */
export async function signOutSession(
  client: AuthClientLike | null,
  onSignedOut?: () => void
): Promise<{ ok: boolean; error?: string }> {
  if (!client) {
    return { ok: false, error: 'AUTH NOT CONFIGURED ON THIS BUILD. RELOAD AFTER ADDING ENV VARS.' }
  }

  const { error } = await client.auth.signOut()
  if (error) {
    return { ok: false, error: error.message }
  }

  onSignedOut?.()
  return { ok: true }
}
