import { z } from 'zod'

export const FEEDBACK_CATEGORIES = [
  'bug',
  'idea',
  'confusing',
  'content',
  'praise',
  'other',
] as const

export const ALL_FEEDBACK_CATEGORIES = [
  'bug',
  'idea',
  'confusing',
  'content',
  'praise',
  'feature',
  'other',
] as const

export const FEEDBACK_SOURCES = ['feedback_page', 'review_page', 'review_complete'] as const
export const VIEWPORT_BUCKETS = ['mobile', 'tablet', 'desktop'] as const

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]
export type AnyFeedbackCategory = (typeof ALL_FEEDBACK_CATEGORIES)[number]
export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number]
export type ViewportBucket = (typeof VIEWPORT_BUCKETS)[number]

/**
 * Strips ASCII control characters while preserving tabs and newlines.
 */
export function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
}

/**
 * Returns true if the non-empty message consists exclusively of URLs/links.
 */
export function isLinksOnlyMessage(input: string): boolean {
  const trimmed = input.trim()
  if (!trimmed) return false
  const tokens = trimmed.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return false
  return tokens.every((token) => /^(https?:\/\/|www\.)\S+$/i.test(token))
}

export function getViewportBucket(width: number): ViewportBucket {
  if (width < 640) return 'mobile'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

export const feedbackSubmissionSchema = z
  .object({
    rating: z.number().int().min(1).max(5).nullable().optional(),
    category: z.enum(ALL_FEEDBACK_CATEGORIES).default('other'),
    message: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .pipe(z.string().max(1000, 'MESSAGE MUST BE 1000 CHARACTERS OR FEWER.'))
      .optional()
      .default(''),
    email: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .pipe(z.string().max(254).email('INVALID EMAIL ADDRESS.').or(z.literal('')))
      .optional()
      .default(''),
    pagePath: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .pipe(z.string().max(200))
      .optional(),
    formulaId: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .pipe(z.string().max(120))
      .nullable()
      .optional(),
    source: z.enum(FEEDBACK_SOURCES).default('feedback_page'),
    appVersion: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .pipe(z.string().max(40))
      .optional(),
    viewportBucket: z.enum(VIEWPORT_BUCKETS).nullable().optional(),
    website: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const hasRating = typeof data.rating === 'number' && data.rating >= 1 && data.rating <= 5
    const msg = data.message.trim()

    if (!hasRating && msg.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'WRITE AT LEAST 5 CHARACTERS OR PICK A RATING.',
      })
    }

    if (msg.length > 0 && isLinksOnlyMessage(msg)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'PLEASE INCLUDE A SHORT NOTE, NOT ONLY LINKS.',
      })
    }
  })

export type FeedbackSubmissionInput = z.infer<typeof feedbackSubmissionSchema>
