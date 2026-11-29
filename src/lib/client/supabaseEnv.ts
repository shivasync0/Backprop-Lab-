/**
 * Checks whether real (non-placeholder) Supabase public env vars are configured.
 * Kept separate from `@supabase/ssr` so client pages do not bundle Supabase unless configured.
 */
export function hasPublicSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return false
  if (url.includes('your-project-ref') || anonKey.includes('your-anon-key')) return false
  return /^https?:\/\//.test(url)
}
