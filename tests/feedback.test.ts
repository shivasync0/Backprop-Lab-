import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

vi.mock('server-only', () => ({}))

import {
  handleAdminFeedbackList,
  handleAdminFeedbackMarkHandled,
  handleFeedbackSubmission,
} from '@/lib/server/feedback-service'
import { isLinksOnlyMessage, stripControlChars } from '@/lib/feedback-schema'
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

  it('validates rating-only submissions, strips control chars, and rejects links-only messages', async () => {
    expect(stripControlChars('hello\u0000\u0007 world\nline2')).toBe('hello world\nline2')
    expect(isLinksOnlyMessage('https://spam.example.com https://other.test')).toBe(true)
    expect(isLinksOnlyMessage('See https://example.com for details')).toBe(false)

    const inserted: Array<Record<string, unknown>> = []
    const adminStub = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted.push(row)
          return { error: null }
        },
      }),
    }

    const linksOnly = await handleFeedbackSubmission(
      { category: 'idea', rating: 5, message: 'https://example.com' },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.2',
      }
    )
    expect(linksOnly.status).toBe(400)

    const ratingOnly = await handleFeedbackSubmission(
      {
        category: 'praise',
        rating: 4,
        message: '\u0000',
        source: 'review_page',
        viewportBucket: 'mobile',
        formulaId: 'softmax',
      },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.2',
      }
    )
    expect(ratingOnly.status).toBe(201)
    expect(inserted).toHaveLength(1)
    expect(inserted[0]?.rating).toBe(4)
    expect(inserted[0]?.source).toBe('review_page')
    expect(inserted[0]?.viewport_bucket).toBe('mobile')
    expect(inserted[0]?.formula_id).toBe('softmax')
  })

  it('rejects honeypot submissions and enforces 5 submissions per hour rate limit', async () => {
    const inserted: Array<Record<string, unknown>> = []
    const adminStub = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted.push(row)
          return { error: null }
        },
      }),
    }

    const botRes = await handleFeedbackSubmission(
      { category: 'bug', rating: 3, message: 'Legit looking text', website: 'https://bot.test' },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.3',
      }
    )
    expect(botRes.status).toBe(400)
    expect(inserted).toHaveLength(0)

    for (let i = 0; i < 5; i++) {
      const okRes = await handleFeedbackSubmission(
        { category: 'confusing', rating: 3, message: `Valid feedback #${i}` },
        {
          resolveUser: async () => null,
          getAdminClient: () => adminStub as never,
          clientIp: '127.0.0.4',
        }
      )
      expect(okRes.status).toBe(201)
    }

    const sixthRes = await handleFeedbackSubmission(
      { category: 'confusing', rating: 3, message: 'Sixth feedback in same hour' },
      {
        resolveUser: async () => null,
        getAdminClient: () => adminStub as never,
        clientIp: '127.0.0.4',
      }
    )
    expect(sixthRes.status).toBe(429)
    expect(sixthRes.headers.get('retry-after')).toBeTruthy()
  })

  it('supports admin mark-as-handled updates and rejects non-admins', async () => {
    process.env.ADMIN_EMAILS = 'admin@backproplab.com'

    const denied = await handleAdminFeedbackMarkHandled(
      { id: 1, handled: true },
      {
        resolveUser: async () => ({ id: 'u1', email: 'user@example.com' }) as never,
        getAdminClient: () => null,
      }
    )
    expect(denied.status).toBe(403)

    const updatedRows: Array<{ id: number; handled_at: string | null }> = []
    const adminStub = {
      from: () => ({
        update: (patch: { handled_at: string | null }) => ({
          eq: async (_col: string, id: number) => {
            updatedRows.push({ id, handled_at: patch.handled_at })
            return { error: null }
          },
        }),
      }),
    }

    const allowed = await handleAdminFeedbackMarkHandled(
      { id: 42, handled: true },
      {
        resolveUser: async () => ({ id: 'a1', email: 'admin@backproplab.com' }) as never,
        getAdminClient: () => adminStub as never,
      }
    )
    expect(allowed.status).toBe(200)
    expect(updatedRows).toHaveLength(1)
    expect(updatedRows[0]?.id).toBe(42)
    expect(updatedRows[0]?.handled_at).toBeTruthy()
  })
})
