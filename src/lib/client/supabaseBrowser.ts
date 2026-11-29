import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types'
import { hasPublicSupabaseEnv } from './supabaseEnv'

export { hasPublicSupabaseEnv }

let browserClient: SupabaseClient<Database> | null = null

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
