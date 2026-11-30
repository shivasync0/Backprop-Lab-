import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import PrivacyPage from '@/app/privacy/page'
import TermsPage from '@/app/terms/page'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { AuthModal } from '@/components/auth/AuthModal'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { GOOGLE_API_LIMITED_USE_NOTICE } from '@/lib/legal'

afterEach(() => {
  cleanup()
})

function collectSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      results.push(...collectSourceFiles(full))
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) {
      results.push(full)
    }
  }
  return results
}

describe('Legal pages (/privacy & /terms), links, and metadata', () => {
  it('renders /privacy with Google Limited Use sentence, DPDP Act 2023, and Settings links', () => {
    render(<PrivacyPage />)

    expect(screen.getByRole('heading', { name: 'PRIVACY POLICY' })).toBeTruthy()
    expect(screen.getByTestId('google-limited-use-notice').textContent).toBe(
      GOOGLE_API_LIMITED_USE_NOTICE
    )
    expect(document.body.textContent).toContain('Digital Personal Data Protection Act, 2023')
    expect(document.body.textContent).toContain('your name, email address, and profile picture')
    expect(document.body.textContent).toContain('Supabase')
    expect(document.body.textContent).toContain('Vercel')
    expect(screen.getByRole('link', { name: /EXPORT OR DELETE DATA IN SETTINGS/i }).getAttribute('href')).toBe(
      '/settings'
    )
  })

  it('renders /terms with educational as-is disclaimer and India governing law TODO-OWNER', () => {
    render(<TermsPage />)

    expect(screen.getByRole('heading', { name: 'TERMS OF SERVICE' })).toBeTruthy()
    expect(document.body.textContent).toContain('TODO-OWNER:')
    expect(document.body.textContent).toContain('laws of India')
    expect(document.body.textContent).toContain('must be independently verified')
  })

  it('renders SiteFooter with /privacy and /terms links', () => {
    render(<SiteFooter />)

    const footer = screen.getByTestId('site-footer')
    expect(footer.querySelector('a[href="/privacy"]')).toBeTruthy()
    expect(footer.querySelector('a[href="/terms"]')).toBeTruthy()
  })

  it('renders Terms and Privacy Policy links in AuthModal opening in a new tab', () => {
    render(
      <AuthModal
        open={true}
        onClose={() => {}}
        user={null}
        conflict={null}
        onConflictChange={() => {}}
        onUserChange={() => {}}
        onExplicitSignOut={() => {}}
        onClearExplicitSignOut={() => {}}
      />
    )

    const notice = screen.getByTestId('auth-modal-legal-notice')
    expect(notice.textContent).toContain(
      'By continuing you agree to the Terms and acknowledge the Privacy Policy.'
    )
    const termsLink = notice.querySelector('a[href="/terms"]')
    const privacyLink = notice.querySelector('a[href="/privacy"]')
    expect(termsLink?.getAttribute('target')).toBe('_blank')
    expect(privacyLink?.getAttribute('target')).toBe('_blank')
  })

  it('includes /privacy and /terms in sitemap.ts and allows them in robots.ts', () => {
    const entries = sitemap().map((e) => e.url)
    expect(entries.some((u) => u.endsWith('/privacy'))).toBe(true)
    expect(entries.some((u) => u.endsWith('/terms'))).toBe(true)

    const robotsConfig = robots()
    const rule = Array.isArray(robotsConfig.rules) ? robotsConfig.rules[0] : robotsConfig.rules
    expect(rule.allow).toContain('/privacy')
    expect(rule.allow).toContain('/terms')
  })

  it('contains no hard-coded real email addresses in src/', () => {
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
    const allowedPlaceholders = new Set(['you@lab.dev', 'you@domain.com'])
    const files = collectSourceFiles(join(process.cwd(), 'src'))

    for (const file of files) {
      const content = readFileSync(file, 'utf-8')
      const matches = content.match(emailRe) ?? []
      for (const match of matches) {
        expect(allowedPlaceholders.has(match), `Unexpected email ${match} in ${file}`).toBe(true)
      }
    }
  })
})
