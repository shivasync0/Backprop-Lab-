import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PublicProfileView } from '@/components/profile'
import { getPublicProfileBySlug, type PublicProfileData } from '@/lib/server/profile-service'
import { createSupabaseAdminClient } from '@/lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'

interface PublicProfilePageProps {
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

export async function generateMetadata({ params }: PublicProfilePageProps): Promise<Metadata> {
  const profile = await safeGetPublicProfile(params.slug)
  if (!profile) {
    return {
      title: 'Profile Not Found',
      robots: { index: false, follow: false },
    }
  }

  const title = `${profile.displayName} (@${profile.slug}) — ${profile.mastery.mastered}/${profile.mastery.total} Mastered`
  const description = `${profile.mastery.mastered} of ${profile.mastery.total} formulas mastered on Backprop Lab · ${profile.streak.current}-day streak.`
  const ogImageUrl = `/u/${profile.slug}/opengraph-image`

  return {
    title,
    description,
    openGraph: {
      type: 'profile',
      title,
      description,
      url: `/u/${profile.slug}`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  }
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const profile = await safeGetPublicProfile(params.slug)
  if (!profile) {
    notFound()
  }

  return <PublicProfileView profile={profile} />
}
