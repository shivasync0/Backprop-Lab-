import 'server-only'

import type { SupabaseClient, User } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  ALL_FEEDBACK_CATEGORIES,
  feedbackSubmissionSchema,
} from '@/lib/feedback-schema'
import { isAdminEmail } from './auth'
import { checkRateLimit } from './rate-limit'
import type { Database } from '@/types'

export { feedbackSubmissionSchema, type FeedbackSubmissionInput } from '@/lib/feedback-schema'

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
    const firstIssue = parsed.error.issues[0]?.message ?? 'UNABLE TO SUBMIT FEEDBACK.'
    return NextResponse.json(
      { error: firstIssue },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  // Hidden honeypot field: reject automated bot submissions without leaking details.
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json(
      { error: 'UNABLE TO SUBMIT FEEDBACK. PLEASE CHECK YOUR INPUT.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const user = await deps.resolveUser()
  const rlKey = user ? `feedback:user:${user.id}` : `feedback:ip:${deps.clientIp ?? 'anon'}`
  const rl = checkRateLimit(rlKey, { maxRequests: 5, windowMs: 60 * 60_000 })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'RATE LIMIT EXCEEDED (MAX 5 PER HOUR). TRY AGAIN LATER.' },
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
      { error: 'FEEDBACK COULD NOT BE SAVED RIGHT NOW.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const {
    rating,
    category,
    message,
    email,
    pagePath,
    formulaId,
    source,
    appVersion,
    viewportBucket,
  } = parsed.data

  const { error } = await admin.from('feedback').insert({
    user_id: user?.id ?? null,
    email: email && email.length > 0 ? email : null,
    rating: rating ?? null,
    category,
    message,
    page_path: pagePath && pagePath.length > 0 ? pagePath : null,
    formula_id: formulaId && formulaId.length > 0 ? formulaId : null,
    source,
    app_version: appVersion && appVersion.length > 0 ? appVersion : null,
    viewport_bucket: viewportBucket ?? null,
  })

  if (error) {
    // Fallback for environments where 00016_review_feedback.sql has not been applied yet:
    // insert using the original 00013_create_feedback.sql columns so feedback is never lost.
    const legacyCategory: 'bug' | 'content' | 'feature' | 'other' =
      category === 'bug' || category === 'content' || category === 'feature'
        ? category
        : category === 'idea'
          ? 'feature'
          : 'other'
    const ratingPrefix = typeof rating === 'number' ? `[Rating ${rating}/5] ` : ''
    const legacyMessageRaw = `${ratingPrefix}${message}`.trim()
    const legacyMessage =
      legacyMessageRaw.length >= 5
        ? legacyMessageRaw.slice(0, 2000)
        : `${legacyMessageRaw} (review feedback)`.trim()

    const { error: fallbackError } = await admin.from('feedback').insert({
      user_id: user?.id ?? null,
      email: email && email.length > 0 ? email : null,
      category: legacyCategory,
      message: legacyMessage,
      page_path: pagePath && pagePath.length > 0 ? pagePath : null,
    })

    if (fallbackError) {
      return NextResponse.json(
        { error: 'FAILED TO SAVE FEEDBACK. TRY AGAIN.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }
  }

  return NextResponse.json(
    { ok: true, message: 'THANKS FOR HELPING IMPROVE BACKPROP LAB.' },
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
    .select(
      'id, user_id, email, rating, category, message, page_path, formula_id, source, app_version, viewport_bucket, handled_at, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(200)

  let rawItems: Array<Record<string, unknown>> = (data ?? []) as Array<Record<string, unknown>>

  if (error) {
    const legacyRes = await admin
      .from('feedback')
      .select('id, user_id, email, category, message, page_path, created_at')
      .order('created_at', { ascending: false })
      .limit(200)

    if (legacyRes.error) {
      return NextResponse.json(
        { error: 'FAILED TO LOAD FEEDBACK.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }
    rawItems = (legacyRes.data ?? []) as Array<Record<string, unknown>>
  }

  const items = rawItems.map((row) => ({
    ...row,
    rating: typeof row.rating === 'number' ? row.rating : null,
    formula_id: typeof row.formula_id === 'string' ? row.formula_id : null,
    source: typeof row.source === 'string' ? row.source : 'feedback_page',
    app_version: typeof row.app_version === 'string' ? row.app_version : null,
    viewport_bucket: typeof row.viewport_bucket === 'string' ? row.viewport_bucket : null,
    handled_at: typeof row.handled_at === 'string' ? row.handled_at : null,
    category: typeof row.category === 'string' ? row.category : 'other',
    created_at: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  }))
  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60_000
  const recentRatings = items
    .filter(
      (item) =>
        typeof item.rating === 'number' &&
        new Date(item.created_at).getTime() >= thirtyDaysAgoMs
    )
    .map((item) => item.rating as number)

  const averageRating30d =
    recentRatings.length > 0
      ? Math.round((recentRatings.reduce((a, b) => a + b, 0) / recentRatings.length) * 100) / 100
      : null

  const countsByCategory: Record<string, number> = {}
  for (const cat of ALL_FEEDBACK_CATEGORIES) {
    countsByCategory[cat] = 0
  }
  for (const item of items) {
    countsByCategory[item.category] = (countsByCategory[item.category] ?? 0) + 1
  }

  return NextResponse.json(
    {
      items,
      summary: {
        averageRating30d,
        ratingsCount30d: recentRatings.length,
        countsByCategory,
      },
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}

const markHandledSchema = z.object({
  id: z.number().int().positive(),
  handled: z.boolean().default(true),
})

export async function handleAdminFeedbackMarkHandled(
  rawBody: unknown,
  deps: {
    resolveUser: () => Promise<User | null>
    getAdminClient: () => SupabaseClient<Database> | null
  }
): Promise<NextResponse> {
  const user = await deps.resolveUser()
  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json(
      { error: 'ADMIN ACCESS REQUIRED.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const parsed = markHandledSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID REQUEST.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const admin = deps.getAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: 'SUPABASE SERVICE ROLE KEY NOT CONFIGURED.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const handledAt = parsed.data.handled ? new Date().toISOString() : null
  const { error } = await admin
    .from('feedback')
    .update({ handled_at: handledAt })
    .eq('id', parsed.data.id)

  if (error) {
    return NextResponse.json(
      { error: 'FAILED TO UPDATE FEEDBACK STATUS.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return NextResponse.json(
    { ok: true, id: parsed.data.id, handled_at: handledAt },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}
