import { z } from 'zod'

export const TRACKABLE_EVENT_TYPES = [
  'page_view',
  'read_complete',
  'snippet_run',
  'snippet_edit',
  'quiz_start',
  'quiz_submit',
  'support_click',
] as const

export type TrackableEventType = (typeof TRACKABLE_EVENT_TYPES)[number]

export const SUPPORT_CLICK_PLACEMENTS = [
  'header',
  'footer',
  'dashboard',
  'thank_you',
  'support_page',
] as const

export type SupportClickPlacement = (typeof SUPPORT_CLICK_PLACEMENTS)[number]

export const supportClickPayloadSchema = z.object({
  placement: z.enum(SUPPORT_CLICK_PLACEMENTS),
})

export const MAX_EVENT_BATCH_SIZE = 50

export const trackEventSchema = z
  .object({
    client_event_id: z.string().uuid('client_event_id must be a valid UUID'),
    type: z.enum(TRACKABLE_EVENT_TYPES),
    formula_id: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'formula_id must be a valid slug')
      .nullable()
      .optional()
      .default(null),
    payload: z
      .record(z.string(), z.unknown())
      .optional()
      .default({})
      .refine((obj) => JSON.stringify(obj).length <= 4096, 'Event payload cannot exceed 4096 bytes'),
    created_at: z.string().datetime().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'support_click') {
      const parsed = supportClickPayloadSchema.safeParse(val.payload)
      if (!parsed.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'support_click requires payload.placement (footer|dashboard|thank_you|support_page)',
          path: ['payload', 'placement'],
        })
      }
    }
  })

export const eventsBatchSchema = z.object({
  events: z
    .array(trackEventSchema)
    .min(1, 'Batch must contain at least 1 event')
    .max(MAX_EVENT_BATCH_SIZE, `Batch cannot exceed ${MAX_EVENT_BATCH_SIZE} events`),
})

export type TrackEventInput = z.infer<typeof trackEventSchema>
export type EventsBatchInput = z.infer<typeof eventsBatchSchema>
