import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'
import {
  buildAuthCallbackUrl,
  ensureAnonymousSession,
  formatExistingAccountMessage,
  isExistingAccountError,
  resetAnonymousSessionLock,
  safeRedirectPath,
  signInToExistingOAuthAccount,
  signOutSession,
  upgradeAnonymousWithOAuth,
  type AuthClientLike,
} from '@/lib/auth-helpers'
import { isProtectedRoute } from '@/middleware'
import { AuthModal } from '@/components/auth'

vi.mock('server-only', () => ({}))

function makeMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-123',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
    is_anonymous: false,
    ...overrides,
  } as User
}

function makeMockAuthClient(overrides: Partial<AuthClientLike['auth']> = {}): AuthClientLike {
  return {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
      signInAnonymously: vi.fn(async () => ({
        data: { user: makeMockUser({ id: 'anon-1', is_anonymous: true }) },
        error: null,
      })),
      linkIdentity: vi.fn(async () => ({ data: { url: 'https://oauth.example' }, error: null })),
      signInWithOAuth: vi.fn(async () => ({ data: { url: 'https://oauth.example' }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
      ...overrides,
    },
  }
}

beforeEach(() => {
  resetAnonymousSessionLock()
})

afterEach(() => {
  cleanup()
})

describe('Auth helper utilities', () => {
  it('validates redirect paths safely against open redirects', () => {
    expect(safeRedirectPath('/learn/probability-and-entropy/cross-entropy')).toBe(
      '/learn/probability-and-entropy/cross-entropy'
    )
    expect(safeRedirectPath('//evil.com')).toBe('/')
    expect(safeRedirectPath('https://evil.com')).toBe('/')
    expect(safeRedirectPath('/\\evil.com')).toBe('/')
    expect(safeRedirectPath(undefined)).toBe('/')
  })

  it('recognizes Supabase existing-account / identity-already-linked errors', () => {
    expect(isExistingAccountError({ code: 'identity_already_exists', message: '' })).toBe(true)
    expect(isExistingAccountError({ code: 'email_exists', message: '' })).toBe(true)
    expect(
      isExistingAccountError({
        code: 'oauth_error',
        message: 'Identity is already linked to another user',
      })
    ).toBe(true)
    expect(isExistingAccountError({ code: 'network_error', message: 'Timeout' })).toBe(false)
    expect(formatExistingAccountMessage('google')).toContain('Google already exists')
  })

  it('identifies protected vs public middleware routes', () => {
    expect(isProtectedRoute('/dashboard')).toBe(true)
    expect(isProtectedRoute('/dashboard/roadmap')).toBe(true)
    expect(isProtectedRoute('/review')).toBe(true)
    expect(isProtectedRoute('/settings')).toBe(true)
    expect(isProtectedRoute('/admin')).toBe(true)
    expect(isProtectedRoute('/analytics')).toBe(true)
    expect(isProtectedRoute('/u/ada-lovelace')).toBe(false)
    expect(isProtectedRoute('/learn')).toBe(false)
    expect(isProtectedRoute('/')).toBe(false)
  })

  it('signs visitor in anonymously once on first visit and deduplicates concurrent calls', async () => {
    const client = makeMockAuthClient()

    const [r1, r2] = await Promise.all([
      ensureAnonymousSession(client),
      ensureAnonymousSession(client),
    ])

    expect(r1.status).toBe('signed-in-anonymous')
    expect(r2.status).toBe('signed-in-anonymous')
    expect(client.auth.signInAnonymously).toHaveBeenCalledTimes(1)
  })

  it('skips anonymous sign-in when session already exists or user explicitly signed out', async () => {
    const existingClient = makeMockAuthClient({
      getUser: vi.fn(async () => ({
        data: { user: makeMockUser({ id: 'existing-1', is_anonymous: false }) },
        error: null,
      })),
    })

    const resExisting = await ensureAnonymousSession(existingClient)
    expect(resExisting.status).toBe('existing')
    expect(existingClient.auth.signInAnonymously).not.toHaveBeenCalled()

    const signedOutClient = makeMockAuthClient()
    const resSkipped = await ensureAnonymousSession(signedOutClient, {
      explicitlySignedOut: true,
    })
    expect(resSkipped).toEqual({ status: 'skipped', reason: 'explicitly-signed-out' })
    expect(signedOutClient.auth.signInAnonymously).not.toHaveBeenCalled()
  })

  it('upgrades anonymous users via linkIdentity for Google and GitHub', async () => {
    const client = makeMockAuthClient({
      getUser: vi.fn(async () => ({
        data: { user: makeMockUser({ id: 'anon-42', is_anonymous: true }) },
        error: null,
      })),
    })

    const res = await upgradeAnonymousWithOAuth(
      client,
      'github',
      '/learn/attention-mechanisms',
      'http://localhost:3000'
    )

    expect(res).toEqual({ ok: true, method: 'linkIdentity' })
    expect(client.auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'github',
      options: {
        redirectTo: buildAuthCallbackUrl(
          'http://localhost:3000',
          '/learn/attention-mechanisms',
          'link',
          'github'
        ),
      },
    })
    expect(client.auth.signInWithOAuth).not.toHaveBeenCalled()
  })

  it('returns clear existing-account conflict instead of silently overwriting anonymous progress', async () => {
    const client = makeMockAuthClient({
      getUser: vi.fn(async () => ({
        data: { user: makeMockUser({ id: 'anon-99', is_anonymous: true }) },
        error: null,
      })),
      linkIdentity: vi.fn(async () => ({
        data: null,
        error: {
          name: 'AuthApiError',
          status: 422,
          code: 'identity_already_exists',
          message: 'Identity is already linked to another user',
        } as never,
      })),
    })

    const res = await upgradeAnonymousWithOAuth(client, 'google', '/learn', 'http://localhost:3000')
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.reason).toBe('account_exists')
      expect(res.message).toContain('Google already exists')
      expect(res.message).toContain('guest progress stays safe')
    }
    expect(client.auth.signInWithOAuth).not.toHaveBeenCalled()
  })

  it('supports explicit existing-account sign-in and clean sign-out', async () => {
    const client = makeMockAuthClient()
    const onSignedOut = vi.fn()

    const switchRes = await signInToExistingOAuthAccount(
      client,
      'google',
      '/learn',
      'http://localhost:3000'
    )
    expect(switchRes).toEqual({ ok: true, method: 'signInWithOAuth' })

    const outRes = await signOutSession(client, onSignedOut)
    expect(outRes).toEqual({ ok: true })
    expect(onSignedOut).toHaveBeenCalledTimes(1)
  })
})

describe('Server auth helpers', () => {
  it('resolves verified user via getUser() and evaluates ADMIN_EMAILS', async () => {
    const { isAdminEmail, resolveServerUser } = await import('@/lib/server/auth')

    const mockUser = makeMockUser({ id: 'srv-1', email: 'Alice@Example.com' })
    const user = await resolveServerUser({
      auth: {
        getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null })),
      },
    } as never)

    expect(user?.id).toBe('srv-1')
    expect(isAdminEmail('alice@example.com', 'bob@x.com, alice@example.com')).toBe(true)
    expect(isAdminEmail('other@example.com', 'alice@example.com')).toBe(false)
  })
})

describe('AuthModal UI flows', () => {
  it('shows Upgrade buttons for anonymous guest and surfaces conflict banner cleanly', async () => {
    const onConflictChange = vi.fn()
    const anonUser = makeMockUser({ id: 'anon-ui', is_anonymous: true })

    const { rerender } = render(
      <AuthModal
        open={true}
        onClose={vi.fn()}
        user={anonUser}
        conflict={null}
        onConflictChange={onConflictChange}
        onUserChange={vi.fn()}
        onExplicitSignOut={vi.fn()}
        onClearExplicitSignOut={vi.fn()}
      />
    )

    expect(screen.getByText('SAVE GUEST PROGRESS')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'UPGRADE WITH GOOGLE' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'UPGRADE WITH GITHUB' })).toBeTruthy()

    // Clicking "ALREADY HAVE AN ACCOUNT?" warns before switching
    fireEvent.click(screen.getByRole('button', { name: 'ALREADY HAVE AN ACCOUNT?' }))
    await waitFor(() => {
      expect(screen.getByTestId('switch-account-warning')).toBeTruthy()
    })

    // Conflict state displays explicit warning + Keep Guest choice
    rerender(
      <AuthModal
        open={true}
        onClose={vi.fn()}
        user={anonUser}
        conflict={{
          provider: 'google',
          message: formatExistingAccountMessage('google'),
        }}
        onConflictChange={onConflictChange}
        onUserChange={vi.fn()}
        onExplicitSignOut={vi.fn()}
        onClearExplicitSignOut={vi.fn()}
      />
    )

    expect(screen.getByTestId('existing-account-conflict')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'KEEP GUEST PROGRESS' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'SWITCH TO EXISTING GOOGLE ACCOUNT' })).toBeTruthy()
  })
})
