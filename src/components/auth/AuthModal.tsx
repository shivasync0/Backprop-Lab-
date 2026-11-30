'use client'

import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Button, Dialog, Tag } from '@/components/ui'
import {
  formatExistingAccountMessage,
  signInToExistingOAuthAccount,
  signOutSession,
  upgradeAnonymousWithOAuth,
  type AuthClientLike,
  type OAuthProvider,
} from '@/lib/auth-helpers'
import { hasPublicSupabaseEnv } from '@/lib/client/supabaseEnv'

async function loadSupabaseClient(): Promise<AuthClientLike | null> {
  if (!hasPublicSupabaseEnv()) return null
  const { getSupabaseBrowserClient } = await import('@/lib/client/supabaseBrowser')
  return getSupabaseBrowserClient() as unknown as AuthClientLike | null
}

export interface AuthConflictState {
  provider: OAuthProvider | null
  message: string
}

export interface AuthModalProps {
  open: boolean
  onClose: () => void
  user: User | null
  conflict: AuthConflictState | null
  onConflictChange: (next: AuthConflictState | null) => void
  onUserChange: (user: User | null) => void
  onExplicitSignOut: () => void
  onClearExplicitSignOut: () => void
}

function getUserDisplayLabel(user: User): string {
  const fullName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null
  return fullName || user.email || 'Signed-in engineer'
}

export function AuthModal({
  open,
  onClose,
  user,
  conflict,
  onConflictChange,
  onUserChange,
  onExplicitSignOut,
  onClearExplicitSignOut,
}: AuthModalProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [showSwitchWarning, setShowSwitchWarning] = useState(false)

  const isAnonymous = Boolean(user?.is_anonymous)

  const dialogTitle = conflict
    ? 'EXISTING ACCOUNT FOUND'
    : isAnonymous
      ? 'SAVE GUEST PROGRESS'
      : user
        ? 'ACCOUNT'
        : 'SIGN IN TO BACKPROP LAB'

  async function handleUpgrade(provider: OAuthProvider) {
    setErrorBanner(null)
    onConflictChange(null)
    setBusyAction(`upgrade-${provider}`)

    const nextPath =
      typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/'
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'

    const supabase = await loadSupabaseClient()
    const res = await upgradeAnonymousWithOAuth(supabase, provider, nextPath, origin)
    setBusyAction(null)

    if (!res.ok) {
      if (res.reason === 'account_exists') {
        onConflictChange({ provider, message: res.message })
      } else {
        setErrorBanner(res.message)
      }
    }
  }

  async function handleSwitchAccount(provider: OAuthProvider) {
    setErrorBanner(null)
    setBusyAction(`switch-${provider}`)

    const nextPath =
      typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/'
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'

    onClearExplicitSignOut()
    const supabase = await loadSupabaseClient()
    const res = await signInToExistingOAuthAccount(supabase, provider, nextPath, origin)
    setBusyAction(null)

    if (!res.ok) {
      setErrorBanner(res.message)
    }
  }

  async function handleStartGuest() {
    const supabase = await loadSupabaseClient()
    if (!supabase) {
      setErrorBanner('AUTH NOT CONFIGURED ON THIS BUILD. SET SUPABASE ENV VARS FIRST.')
      return
    }
    setErrorBanner(null)
    setBusyAction('guest')
    onClearExplicitSignOut()
    const { data, error } = await supabase.auth.signInAnonymously()
    setBusyAction(null)

    if (error) {
      setErrorBanner(error.message)
      return
    }
    onUserChange(data.user)
    onClose()
  }

  async function handleSignOut() {
    setErrorBanner(null)
    setBusyAction('signout')
    const supabase = await loadSupabaseClient()
    const res = await signOutSession(supabase, onExplicitSignOut)
    setBusyAction(null)

    if (!res.ok) {
      setErrorBanner(res.error ?? 'SIGN OUT FAILED. RELOAD THE PAGE AND TRY AGAIN.')
      return
    }
    onConflictChange(null)
    setShowSwitchWarning(false)
    onUserChange(null)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        setErrorBanner(null)
        setShowSwitchWarning(false)
        onClose()
      }}
      title={dialogTitle}
    >
      <div className="space-y-5">
        {errorBanner && (
          <div
            role="alert"
            className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
          >
            {errorBanner}
          </div>
        )}

        {/* Existing-account conflict banner: never silently drop anonymous progress */}
        {conflict && (
          <div
            role="alert"
            data-testid="existing-account-conflict"
            className="space-y-4 rounded-none border-3 border-border bg-paper p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="overdue">PROGRESS PRESERVED</Tag>
              {conflict.provider && <Tag variant="default">{conflict.provider.toUpperCase()}</Tag>}
            </div>

            <p className="font-serif text-prose text-ink">
              {conflict.message || formatExistingAccountMessage(conflict.provider)}
            </p>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onConflictChange(null)
                  onClose()
                }}
              >
                KEEP GUEST PROGRESS
              </Button>
              {conflict.provider ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => void handleSwitchAccount(conflict.provider!)}
                >
                  SWITCH TO EXISTING {conflict.provider.toUpperCase()} ACCOUNT
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleSwitchAccount('google')}
                  >
                    SWITCH TO GOOGLE
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleSwitchAccount('github')}
                  >
                    SWITCH TO GITHUB
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Anonymous guest upgrade flow */}
        {isAnonymous && !conflict && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="read">GUEST SESSION</Tag>
              <span className="font-mono text-label uppercase text-ink">
                PROGRESS TRACKED LOCALLY
              </span>
            </div>

            <p className="font-serif text-prose text-ink">
              Your reading progress, quiz attempts, and review schedule are already tracked under
              your guest session. Link Google or GitHub via <code>linkIdentity</code> to keep every
              formula across devices.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="primary"
                disabled={busyAction !== null}
                onClick={() => void handleUpgrade('google')}
              >
                {busyAction === 'upgrade-google' ? 'LINKING...' : 'UPGRADE WITH GOOGLE'}
              </Button>
              <Button
                variant="secondary"
                disabled={busyAction !== null}
                onClick={() => void handleUpgrade('github')}
              >
                {busyAction === 'upgrade-github' ? 'LINKING...' : 'UPGRADE WITH GITHUB'}
              </Button>
            </div>

            <div className="border-t-3 border-border pt-4">
              {!showSwitchWarning ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowSwitchWarning(true)}
                    className="focus-ring font-mono text-label font-bold uppercase text-ink underline underline-offset-4"
                  >
                    ALREADY HAVE AN ACCOUNT?
                  </button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleSignOut()}
                  >
                    SIGN OUT
                  </Button>
                </div>
              ) : (
                <div
                  data-testid="switch-account-warning"
                  className="space-y-3 border-3 border-border bg-yellow p-3 text-on-yellow"
                >
                  <p className="font-mono text-label font-bold uppercase">
                    WARNING: SWITCHING ACCOUNTS WILL NOT MERGE CURRENT GUEST PROGRESS. TRY UPGRADE
                    ABOVE FIRST IF THIS BROWSER HAS NEW PROGRESS.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => void handleSwitchAccount('google')}
                    >
                      SIGN IN GOOGLE
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => void handleSwitchAccount('github')}
                    >
                      SIGN IN GITHUB
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => setShowSwitchWarning(false)}>
                      CANCEL
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Signed-out flow */}
        {!user && !conflict && (
          <div className="space-y-4">
            <p className="font-serif text-prose text-ink">
              Sign in with Google or GitHub, or start a guest session immediately.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="primary"
                disabled={busyAction !== null}
                onClick={() => void handleSwitchAccount('google')}
              >
                SIGN IN WITH GOOGLE
              </Button>
              <Button
                variant="secondary"
                disabled={busyAction !== null}
                onClick={() => void handleSwitchAccount('github')}
              >
                SIGN IN WITH GITHUB
              </Button>
            </div>

            <div className="border-t-3 border-border pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={busyAction !== null}
                onClick={() => void handleStartGuest()}
              >
                CONTINUE AS GUEST
              </Button>
            </div>
          </div>
        )}

        {/* Full upgraded account details */}
        {user && !isAnonymous && !conflict && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="mastered">ACCOUNT LINKED</Tag>
              <span className="font-mono text-label uppercase text-ink">
                {getUserDisplayLabel(user)}
              </span>
            </div>

            <p className="font-serif text-prose text-ink">
              Your learning state, mastery checks, and SM-2 review queue are synced to your account.
            </p>

            <div className="flex flex-wrap justify-end gap-3 border-t-3 border-border pt-4">
              <Button
                variant="danger"
                size="sm"
                disabled={busyAction !== null}
                onClick={() => void handleSignOut()}
              >
                {busyAction === 'signout' ? 'SIGNING OUT...' : 'SIGN OUT'}
              </Button>
            </div>
          </div>
        )}

        <p
          data-testid="auth-modal-legal-notice"
          className="border-t-2 border-border pt-3 font-serif text-sm text-pencil"
        >
          By continuing you agree to the{' '}
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand font-bold text-ink underline underline-offset-4"
          >
            Terms
          </a>{' '}
          and acknowledge the{' '}
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex min-h-[44px] items-center font-hand font-bold text-ink underline underline-offset-4"
          >
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </Dialog>
  )
}
