import 'server-only'

import type { SupabaseClient, User } from '@supabase/supabase-js'
import { createSupabaseServerClient } from './supabaseServer'
import type { Database } from '@/types'

export interface AuthenticatedContext {
  user: User | null
  isAnonymous: boolean
  isOwner: boolean
}

/**
 * Checks whether an email matches the ADMIN_EMAILS comma-separated allowlist.
 */
export function isAdminEmail(
  email: string | undefined | null,
  adminEmailsRaw = process.env.ADMIN_EMAILS
): boolean {
  if (!email || !adminEmailsRaw) return false
  const normalized = email.trim().toLowerCase()
  const allowlist = adminEmailsRaw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
  return allowlist.includes(normalized)
}

/**
 * Resolves the verified Supabase Auth user from an injected or request-scoped server client.
 * Uses auth.getUser() so the JWT is validated by Supabase Auth (never trusts unverified cookies).
 */
export async function resolveServerUser(
  client: Pick<SupabaseClient<Database>, 'auth'> | null
): Promise<User | null> {
  if (!client) return null
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) return null
  return data.user
}

/**
 * Server helper returning the authenticated Supabase user (anonymous or upgraded), or null.
 */
export async function getUser(): Promise<User | null> {
  const client = createSupabaseServerClient()
  return resolveServerUser(client)
}

/**
 * Server helper returning the verified user plus anonymous/owner flags.
 */
export async function getAuthContext(): Promise<AuthenticatedContext> {
  const user = await getUser()
  if (!user) {
    return { user: null, isAnonymous: false, isOwner: false }
  }

  const appRole = typeof user.app_metadata?.role === 'string' ? user.app_metadata.role : undefined

  return {
    user,
    isAnonymous: Boolean(user.is_anonymous),
    isOwner: appRole === 'owner' || isAdminEmail(user.email),
  }
}

export type AdminEmailAccessResult =
  | {
      authorized: true
      user: {
        id: string
        email: string
      }
    }
  | {
      authorized: false
      status: 401 | 403
      reason: 'unauthenticated' | 'forbidden'
      email: string | null
    }

/**
 * Strictly verifies server-side session and ADMIN_EMAILS allowlist membership for `/admin`.
 * Rejects unauthenticated visitors (401) and anonymous or non-allowlisted accounts (403).
 */
export async function requireAdminEmailAccess(
  resolveUser: () => Promise<User | null> = getUser,
  adminEmailsRaw = process.env.ADMIN_EMAILS
): Promise<AdminEmailAccessResult> {
  const user = await resolveUser()
  if (!user) {
    return {
      authorized: false,
      status: 401,
      reason: 'unauthenticated',
      email: null,
    }
  }

  const email = typeof user.email === 'string' && user.email.trim().length > 0 ? user.email : null
  if (user.is_anonymous || !email || !isAdminEmail(email, adminEmailsRaw)) {
    return {
      authorized: false,
      status: 403,
      reason: 'forbidden',
      email,
    }
  }

  return {
    authorized: true,
    user: {
      id: user.id,
      email,
    },
  }
}
