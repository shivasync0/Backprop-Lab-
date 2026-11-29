import 'server-only'

import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import type { Database } from '@/types'

/**
 * Checks whether real (non-placeholder) Supabase public env vars are present on the server.
 */
export function hasServerSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return false
  if (url.includes('your-project-ref') || anonKey.includes('your-anon-key')) return false
  return /^https?:\/\//.test(url)
}

/**
 * Creates a request-scoped Supabase server client wired to Next.js cookies().
 * Never share instances across requests.
 */
export function createSupabaseServerClient(): SupabaseClient<Database> | null {
  if (!hasServerSupabaseEnv()) return null

  const cookieStore = cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          const isProd = process.env.NODE_ENV === 'production'
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, {
                ...options,
                sameSite: options?.sameSite ?? 'lax',
                path: options?.path ?? '/',
                secure: isProd ? true : options?.secure,
              })
            })
          } catch {
            // Calling setAll from a Server Component throws; middleware handles session refresh.
          }
        },
      },
    }
  )
}
