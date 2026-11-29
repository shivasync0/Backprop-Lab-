import { createPublicProfileImageResponse } from '@/lib/og/publicProfileOg'
import { getPublicProfileBySlug, type PublicProfileData } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
export const alt = 'Backprop Lab public progress card'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

interface OpenGraphImageProps {
  params: {
    slug: string
  }
}

async function safeGetPublicProfile(slug: string): Promise<PublicProfileData | null> {
  try {
    return await getPublicProfileBySlug(slug, {
      getAdminClient: () => createSupabaseAdminClient(),
    })
  } catch {
    return null
  }
}

export default async function OpenGraphImage({ params }: OpenGraphImageProps) {
  const profile = await safeGetPublicProfile(params.slug)
  if (!profile) {
    return new Response('Not Found', { status: 404 })
  }

  return createPublicProfileImageResponse(profile)
}
