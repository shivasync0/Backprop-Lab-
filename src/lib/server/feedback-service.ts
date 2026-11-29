import 'server-only'

import { z } from 'zod'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isAdminEmail } from './auth'
import { checkRateLimit } from './rate-limit'
import type { Database } from '@/types'

export const feedbackSubmissionSchema = z.object({
  category: z.enum(['bug', 'content', 'feature', 'other']).default('other'),
  message: z
    .string()
    .trim()
    .min(5, 'MESSAGE MUST BE AT LEAST 5 CHARACTERS.')
    .max(2000, 'MESSAGE MUST BE 2000 CHARACTERS OR FEWER.'),
  email: z.string().trim().max(254).email('INVALID EMAIL ADDRESS.').optional().or(z.literal('')),
  pagePath: z.string().trim().max(200).optional(),
})

export type FeedbackSubmissionInput = z.infer<typeof feedbackSubmissionSchema>

export interface FeedbackServiceDeps {
  resolveUser: () => Promise<User | null>
  getAdminClient: () => SupabaseClient<Database> | null
  clientIp?: string
}

export async function handleFeedbackSubmission(
  rawBody: unknown,
  deps: FeedbackServiceDeps
): Promise<NextResponse> {
  const parsed = feedbackSubmissionSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'INVALID FEEDBACK PAYLOAD.'
    return NextResponse.json(
      { error: firstIssue },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const user = await deps.resolveUser()
  const rlKey = user ? `feedback:user:${user.id}` : `feedback:ip:${deps.clientIp ?? 'anon'}`
  const rl = checkRateLimit(rlKey, { maxRequests: 10, windowMs: 60 * 60_000 })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'RATE LIMIT EXCEEDED. TRY AGAIN LATER.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(rl.retryAfterSeconds),
        },
      }
    )
  }

  const admin = deps.getAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: 'FEEDBACK STORAGE IS NOT CONFIGURED ON THIS ENVIRONMENT.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { category, message, email, pagePath } = parsed.data
  const { error } = await admin.from('feedback').insert({
    user_id: user?.id ?? null,
    email: email && email.length > 0 ? email : (user?.email ?? null),
    category,
    message,
    page_path: pagePath && pagePath.length > 0 ? pagePath : null,
  })

  if (error) {
    return NextResponse.json(
      { error: 'FAILED TO SAVE FEEDBACK. TRY AGAIN.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return NextResponse.json(
    { ok: true, message: 'FEEDBACK LOGGED. ADMIN ONLY.' },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  )
}

export async function handleAdminFeedbackList(deps: {
  resolveUser: () => Promise<User | null>
  getAdminClient: () => SupabaseClient<Database> | null
}): Promise<NextResponse> {
  const user = await deps.resolveUser()
  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json(
      { error: 'ADMIN ACCESS REQUIRED.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const admin = deps.getAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: 'SUPABASE SERVICE ROLE KEY NOT CONFIGURED.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { data, error } = await admin
    .from('feedback')
    .select('id, user_id, email, category, message, page_path, created_at')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    return NextResponse.json(
      { error: 'FAILED TO LOAD FEEDBACK.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return NextResponse.json(
    { items: data ?? [] },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}
