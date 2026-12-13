import type { MetadataRoute } from 'next'

function getSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000'
  return raw.replace(/\/+$/, '')
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin()
  const now = new Date('2026-11-30T00:00:00.000Z')

  return [
    { url: `${origin}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${origin}/learn`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${origin}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${origin}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${origin}/changelog`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${origin}/feedback`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${origin}/support`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${origin}/leaderboard`, lastModified: now, changeFrequency: 'daily', priority: 0.5 },
  ]
}
