import type { MetadataRoute } from 'next'

function getSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000'
  return raw.replace(/\/+$/, '')
}

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin()

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/learn', '/privacy', '/terms', '/support', '/changelog', '/feedback', '/leaderboard'],
        disallow: ['/admin', '/api/', '/auth/', '/settings', '/dashboard', '/review'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  }
}
