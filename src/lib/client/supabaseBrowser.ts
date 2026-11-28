import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types'

let browserClient: SupabaseClient<Database> | null = null

/**
 * Checks whether real (non-placeholder) Supabase public env vars are configured.
 */
export function hasPublicSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return false
  if (url.includes('your-project-ref') || anonKey.includes('your-anon-key')) return false
  return /^https?:\/\//.test(url)
}

/**
 * Returns the singleton Supabase browser client using @supabase/ssr,
 * or null when public Supabase env vars are not configured.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!hasPublicSupabaseEnv()) return null
  if (!browserClient) {
    browserClient = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
    )
  }
  return browserClient
}
