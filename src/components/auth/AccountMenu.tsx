'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  ensureAnonymousSession,
  formatExistingAccountMessage,
  signOutSession,
  type AuthClientLike,
  type OAuthProvider,
} from '@/lib/auth-helpers'
import { hasPublicSupabaseEnv } from '@/lib/client/supabaseEnv'
import type { AuthConflictState } from './AuthModal'

const AuthModal = dynamic(() => import('./AuthModal').then((mod) => mod.AuthModal), {
  ssr: false,
})

const EXPLICIT_SIGNOUT_STORAGE_KEY = 'backprop_explicit_signout'

function readExplicitSignOutFlag(): boolean {
  try {
    return window.sessionStorage.getItem(EXPLICIT_SIGNOUT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeExplicitSignOutFlag(signedOut: boolean): void {
  try {
    if (signedOut) {
      window.sessionStorage.setItem(EXPLICIT_SIGNOUT_STORAGE_KEY, '1')
    } else {
      window.sessionStorage.removeItem(EXPLICIT_SIGNOUT_STORAGE_KEY)
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

function getAccountShortLabel(user: User): string {
  const fullName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : ''
  const raw = (fullName || user.email || 'USER').split('@')[0] ?? 'USER'
  return raw.slice(0, 10).toUpperCase()
}

/**
 * Header auth bootstrap & account menu:
 * - Signs first-time visitors in anonymously so progress tracks immediately
 * - Exposes Upgrade (linkIdentity) and Sign Out via AuthModal & dropdown menu
 */
export function AccountMenu() {
  const [user, setUser] = useState<User | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [conflict, setConflict] = useState<AuthConflictState | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (
      params.has('code') ||
      (params.has('error') && params.has('error_description'))
    ) {
      window.location.replace(`/auth/callback${window.location.search}`)
      return
    }

    const authError = params.get('auth_error')
    const authRequired = params.get('auth')
    const rawProvider = params.get('provider')
    const provider: OAuthProvider | null =
      rawProvider === 'google' || rawProvider === 'github' ? rawProvider : null

    if (authError === 'account_exists') {
      setConflict({
        provider,
        message: formatExistingAccountMessage(provider),
      })
      setModalOpen(true)
      params.delete('auth_error')
      params.delete('provider')
      const cleaned = params.toString()
      window.history.replaceState({}, '', window.location.pathname + (cleaned ? `?${cleaned}` : ''))
    } else if (authRequired === 'required') {
      setModalOpen(true)
    }

    if (!hasPublicSupabaseEnv()) return

    let active = true
    let unsubscribe: (() => void) | null = null

    void import('@/lib/client/supabaseBrowser').then(({ getSupabaseBrowserClient }) => {
      if (!active) return
      const rawClient = getSupabaseBrowserClient()
      const client = rawClient as unknown as AuthClientLike | null
      if (!rawClient || !client) return

      void ensureAnonymousSession(client, {
        explicitlySignedOut: readExplicitSignOutFlag(),
      }).then((res) => {
        if (!active) return
        if (res.status === 'existing' || res.status === 'signed-in-anonymous') {
          setUser(res.user)
          if (res.user) {
            try {
              const prevUserId = window.localStorage.getItem('backprop_active_user_id')
              if (prevUserId && prevUserId !== res.user.id) {
                window.localStorage.removeItem('backprop_event_queue_v1')
              }
              window.localStorage.setItem('backprop_active_user_id', res.user.id)
            } catch {
              // Ignore storage access errors in restricted browsing modes.
            }
          }
        }
      })

      const {
        data: { subscription },
      } = rawClient.auth.onAuthStateChange((event, session) => {
        if (!active) return
        const nextUser = session?.user ?? null
        setUser(nextUser)
        try {
          const prevUserId = window.localStorage.getItem('backprop_active_user_id')
          if (event === 'SIGNED_OUT' || !nextUser) {
            window.localStorage.removeItem('backprop_event_queue_v1')
            window.localStorage.removeItem('backprop_active_user_id')
          } else {
            if (prevUserId && prevUserId !== nextUser.id) {
              window.localStorage.removeItem('backprop_event_queue_v1')
            }
            window.localStorage.setItem('backprop_active_user_id', nextUser.id)
          }
        } catch {
          // Ignore storage access errors in restricted browsing modes.
        }
        if (nextUser) {
          writeExplicitSignOutFlag(false)
        }
      })
      unsubscribe = () => subscription.unsubscribe()
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return

    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  async function handleMenuSignOut() {
    if (!hasPublicSupabaseEnv()) return
    const { getSupabaseBrowserClient } = await import('@/lib/client/supabaseBrowser')
    const client = getSupabaseBrowserClient() as unknown as AuthClientLike | null
    const res = await signOutSession(client, () => writeExplicitSignOutFlag(true))
    if (res.ok) {
      setMenuOpen(false)
      setUser(null)
    }
  }

  return (
    <div ref={menuRef} className="relative shrink-0">
      {user?.is_anonymous ? (
        <button
          type="button"
          data-testid="account-menu-button"
          onClick={() => setModalOpen(true)}
          className="transition-interact focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-none border-2 border-on-band bg-yellow px-2 py-1 font-mono text-label font-bold uppercase text-on-yellow hover:translate-x-[1px] hover:translate-y-[1px]"
        >
          <span>GUEST</span>
          <span className="hidden sm:inline">· SAVE</span>
        </button>
      ) : user ? (
        <>
          <button
            type="button"
            data-testid="account-menu-button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-none border-2 border-on-band bg-band px-2 py-1 font-mono text-label font-bold uppercase text-on-band"
          >
            <span>{getAccountShortLabel(user)}</span>
            <span aria-hidden="true">▾</span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              data-testid="account-dropdown"
              className="absolute right-0 top-full z-50 mt-2 w-56 rounded-none border-3 border-border bg-paper p-2 text-ink shadow-hard"
            >
              <p className="truncate border-b-3 border-border px-2 py-1.5 font-mono text-label uppercase text-ink">
                {user.email ?? 'LINKED ACCOUNT'}
              </p>
              <Link
                href="/dashboard"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="focus-ring mt-1 block w-full px-2 py-1.5 text-left font-mono text-label font-bold uppercase hover:bg-yellow hover:text-on-yellow"
              >
                DASHBOARD
              </Link>
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="focus-ring mt-1 block w-full px-2 py-1.5 text-left font-mono text-label font-bold uppercase hover:bg-yellow hover:text-on-yellow"
              >
                PUBLIC PROFILE SETTINGS
              </Link>
              <Link
                href="/privacy"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="focus-ring mt-1 block w-full px-2 py-1.5 text-left font-mono text-label font-bold uppercase hover:bg-yellow hover:text-on-yellow"
              >
                PRIVACY &amp; DATA
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  setModalOpen(true)
                }}
                className="focus-ring mt-1 block w-full px-2 py-1.5 text-left font-mono text-label font-bold uppercase hover:bg-yellow hover:text-on-yellow"
              >
                ACCOUNT SETTINGS
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleMenuSignOut()}
                className="focus-ring mt-1 block w-full px-2 py-1.5 text-left font-mono text-label font-bold uppercase hover:bg-red hover:text-on-red"
              >
                SIGN OUT
              </button>
            </div>
          )}
        </>
      ) : (
        <button
          type="button"
          data-testid="account-menu-button"
          onClick={() => setModalOpen(true)}
          className="focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none border-2 border-on-band bg-band px-2 py-1 font-mono text-label font-bold uppercase text-on-band hover:bg-yellow hover:text-on-yellow"
        >
          SIGN IN
        </button>
      )}

      {modalOpen && (
        <AuthModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          user={user}
          conflict={conflict}
          onConflictChange={setConflict}
          onUserChange={setUser}
          onExplicitSignOut={() => writeExplicitSignOutFlag(true)}
          onClearExplicitSignOut={() => writeExplicitSignOutFlag(false)}
        />
      )}
    </div>
  )
}
