import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'
import { upgradeAnonymousWithOAuth } from '@/lib/auth-helpers'
import { buildOAuthFallbackRedirect } from '@/middleware'
import nextConfig from '../next.config.mjs'

vi.mock('@/lib/server/supabaseServer', () => ({
  createSupabaseServerClient: vi.fn(() => null),
}))

describe('OAuth PKCE Site-URL fallback redirect', () => {
  it('redirects /?code=... to /auth/callback?code=... with no-store headers', () => {
    const req = new NextRequest('http://localhost:3000/?code=ea266299-0d0e-4664-a156-a17324d666cb')
    const res = buildOAuthFallbackRedirect(req)

    expect(res).not.toBeNull()
    expect(res?.status).toBe(307)
    expect(res?.headers.get('location')).toBe(
      'http://localhost:3000/auth/callback?code=ea266299-0d0e-4664-a156-a17324d666cb'
    )
    expect(res?.headers.get('cache-control')).toBe('no-store, private, max-age=0')
    expect(res?.headers.get('pragma')).toBe('no-cache')
  })

  it('preserves non-root pathname as next when ?code= lands on another route', () => {
    const req = new NextRequest('http://localhost:3000/learn?code=pkce-123')
    const res = buildOAuthFallbackRedirect(req)

    expect(res).not.toBeNull()
    expect(res?.headers.get('location')).toBe(
      'http://localhost:3000/auth/callback?code=pkce-123&next=%2Flearn'
    )
  })

  it('forwards OAuth error responses that land on the Site URL', () => {
    const req = new NextRequest(
      'http://localhost:3000/?error=access_denied&error_description=User+denied+access'
    )
    const res = buildOAuthFallbackRedirect(req)

    expect(res).not.toBeNull()
    expect(res?.headers.get('location')).toContain('/auth/callback?error=access_denied')
  })

  it('returns null on /auth/callback and on normal requests without code', () => {
    expect(
      buildOAuthFallbackRedirect(new NextRequest('http://localhost:3000/auth/callback?code=abc'))
    ).toBeNull()
    expect(buildOAuthFallbackRedirect(new NextRequest('http://localhost:3000/'))).toBeNull()
  })
})

describe('/auth/callback cache & security headers', () => {
  it('returns Cache-Control: no-store on callback redirects', async () => {
    const { GET } = await import('@/app/auth/callback/route')
    const req = new NextRequest('http://localhost:3000/auth/callback?code=test-code')
    const res = await GET(req)

    expect(res.status).toBe(307)
    expect(res.headers.get('cache-control')).toBe('no-store, private, max-age=0')
    expect(res.headers.get('pragma')).toBe('no-cache')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })
})

describe('2026 security & DPDP headers in next.config.mjs', () => {
  it('configures HSTS, X-Frame-Options, COOP, and no-store on /api and /auth', async () => {
    const headerRules = await nextConfig.headers?.()
    expect(headerRules).toBeDefined()

    const globalRule = headerRules?.find((r: { source: string }) => r.source === '/(.*)')
    const apiRule = headerRules?.find(
      (r: { source: string }) => r.source === '/api/((?!community-stats|community-live).*)'
    )
    const authRule = headerRules?.find((r: { source: string }) => r.source === '/auth/(.*)')

    expect(globalRule?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'Strict-Transport-Security' }),
        expect.objectContaining({ key: 'X-Frame-Options', value: 'DENY' }),
        expect.objectContaining({ key: 'X-Content-Type-Options', value: 'nosniff' }),
        expect.objectContaining({
          key: 'Cross-Origin-Opener-Policy',
          value: 'same-origin-allow-popups',
        }),
      ])
    )
    expect(apiRule?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'Cache-Control', value: 'no-store, private, max-age=0' }),
      ])
    )
    expect(authRule?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'Cache-Control', value: 'no-store, private, max-age=0' }),
      ])
    )
  })
})

describe('upgradeAnonymousWithOAuth manual linking fallback', () => {
  it('falls back to signInWithOAuth when manual linking is disabled', async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null })
    const linkIdentity = vi
      .fn()
      .mockResolvedValue({ error: { message: 'Manual linking is disabled' } })

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'anon-1', is_anonymous: true } },
          error: null,
        }),
        signInAnonymously: vi.fn(),
        linkIdentity,
        signInWithOAuth,
        signOut: vi.fn(),
      },
    }

    const res = await upgradeAnonymousWithOAuth(
      client,
      'google',
      '/learn',
      'https://backprop.vercel.app'
    )

    expect(linkIdentity).toHaveBeenCalledTimes(1)
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://backprop.vercel.app/auth/callback?next=%2Flearn&mode=signin&provider=google',
      },
    })
    expect(res).toEqual({ ok: true, method: 'signInWithOAuth' })
  })
})
