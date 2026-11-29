import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

vi.mock('server-only', () => ({}))

import { handleAdminFeedbackList, handleFeedbackSubmission } from '@/lib/server/feedback-service'
import { resetRateLimitsForTest } from '@/lib/server/rate-limit'

describe('Feedback table RLS & server handlers', () => {
  beforeEach(() => {
    resetRateLimitsForTest()
  })

  it('enables RLS on public.feedback and blocks all client SELECT/UPDATE/DELETE access', () => {
    const sql = readFileSync(
      join(process.cwd(), 'supabase', 'migrations', '00013_create_feedback.sql'),
      'utf-8'
    )

    expect(sql).toMatch(/create table public\.feedback/i)
    expect(sql).toMatch(/alter table public\.feedback enable row level security;/i)
    expect(sql).toMatch(/for insert/i)
    expect(sql).not.toMatch(/for select/i)
    expect(sql).toMatch(
      /revoke select, update, delete on public\.feedback from anon, authenticated;/i
    )
  })

  it('rejects short feedback messages and saves valid submissions', async () => {
    const inserted: Array<Record<string, unknown>> = []
    const adminStub = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted.push(row)
          return { error: null }
        },
      }),
    }

    const bad = await handleFeedbackSubmission(
      { category: 'bug', message: 'hi' },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.1',
      }
    )
    expect(bad.status).toBe(400)
    expect(inserted).toHaveLength(0)

    const good = await handleFeedbackSubmission(
      { category: 'content', message: 'Softmax sign looks great in worked example.' },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.1',
      }
    )
    expect(good.status).toBe(201)
    expect(inserted).toHaveLength(1)
    expect(inserted[0]?.category).toBe('content')
  })

  it('denies /api/admin/feedback to non-admins and returns rows to ADMIN_EMAILS', async () => {
    process.env.ADMIN_EMAILS = 'admin@backproplab.com'

    const denied = await handleAdminFeedbackList({
      resolveUser: async () => ({ id: 'u1', email: 'user@example.com' }) as never,
      getAdminClient: () => null,
    })
    expect(denied.status).toBe(403)

    const adminStub = {
      from: () => ({
        select: () => ({
          order: () => ({
            limit: async () => ({
              data: [{ id: 1, category: 'bug', message: 'Test feedback item' }],
              error: null,
            }),
          }),
        }),
      }),
    }

    const allowed = await handleAdminFeedbackList({
      resolveUser: async () => ({ id: 'a1', email: 'admin@backproplab.com' }) as never,
      getAdminClient: () => adminStub as never,
    })
    expect(allowed.status).toBe(200)
    const json = (await allowed.json()) as { items: Array<{ id: number }> }
    expect(json.items).toHaveLength(1)
  })
})
