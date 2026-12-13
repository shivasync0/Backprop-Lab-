export const SUPPORT_MIN_MASTERED = 5
export const SUPPORT_THANK_YOU_COOLDOWN_DAYS = 7
export const SUPPORT_THANK_YOU_COOLDOWN_MS = SUPPORT_THANK_YOU_COOLDOWN_DAYS * 24 * 60 * 60 * 1000
export const SUPPORT_THANK_YOU_STORAGE_KEY = 'backprop_support_thank_you_last_shown_v1'
export const SUPPORT_FIRST_VISIT_ACK_KEY = 'backprop_first_visit_notice_ack_v1'

export const SUPPORT_PLACEMENTS = ['header', 'footer', 'dashboard', 'thank_you', 'support_page'] as const
export type SupportPlacement = (typeof SUPPORT_PLACEMENTS)[number]

export const SUPPORT_LINK_LABELS = {
  default: 'Buy me a coffee',
  lighter: 'Fuel the next formula',
} as const

export type SupportLabelVariant = keyof typeof SUPPORT_LINK_LABELS

/**
 * Owner-maintained monthly cost breakdown shown on /support.
 * Leave values null until real monthly figures are filled in; no numbers are shown while null.
 */
export const SUPPORT_MONTHLY_COSTS: {
  hosting: number | null
  domain: number | null
  database: number | null
  currency: string
  todoNotice: string
} = {
  hosting: null,
  domain: null,
  database: null,
  currency: 'USD',
  todoNotice: 'TODO-OWNER: Fill in real monthly hosting, domain, and database figures in src/lib/support.ts.',
}

const ALLOWED_SUPPORT_HOSTS = new Set(['buymeacoffee.com', 'www.buymeacoffee.com'])

/**
 * Validates NEXT_PUBLIC_SUPPORT_URL: must be an https URL on buymeacoffee.com.
 * Returns null silently when unset, empty, or invalid.
 */
export function parseSupportUrl(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') return null
    if (!ALLOWED_SUPPORT_HOSTS.has(parsed.hostname.toLowerCase())) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function getSupportUrl(): string | null {
  return parseSupportUrl(process.env.NEXT_PUBLIC_SUPPORT_URL)
}

export function shouldShowDashboardSupportCard(
  masteredCount: number,
  supportUrl: string | null = getSupportUrl()
): boolean {
  return (
    Boolean(parseSupportUrl(supportUrl)) &&
    Number.isFinite(masteredCount) &&
    masteredCount >= SUPPORT_MIN_MASTERED
  )
}

export function canShowSupportThankYou(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!storage) return false
  try {
    // Never show on the user's first visit before they have acknowledged/seen the site
    const firstVisitAck = storage.getItem(SUPPORT_FIRST_VISIT_ACK_KEY)
    if (firstVisitAck !== '1') return false

    const raw = storage.getItem(SUPPORT_THANK_YOU_STORAGE_KEY)
    if (!raw) return true
    const lastShownMs = Number(raw)
    if (!Number.isFinite(lastShownMs)) return true
    return nowMs - lastShownMs >= SUPPORT_THANK_YOU_COOLDOWN_MS
  } catch {
    return false
  }
}

export function markSupportThankYouShown(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  nowMs: number = Date.now()
): void {
  if (!storage) return
  try {
    storage.setItem(SUPPORT_THANK_YOU_STORAGE_KEY, String(nowMs))
  } catch {
    // Ignore unavailable storage
  }
}
