export const LEGAL_EFFECTIVE_DATE = '2026-11-30'
export const LEGAL_LAST_UPDATED_DATE = '2026-11-30'

export const JURISDICTION_CITY_PLACEHOLDER = 'TODO-OWNER: <City, State>, India'

export const GOOGLE_API_LIMITED_USE_NOTICE =
  "Backprop Lab's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements."

/**
 * Reads the public contact / grievance email from NEXT_PUBLIC_CONTACT_EMAIL.
 * Never hard-codes a real email address in source.
 */
export function getPublicContactEmail(): string | null {
  const raw = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()
  if (!raw) return null
  return raw
}
