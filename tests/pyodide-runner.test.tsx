import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  createPyodideRunner,
  type PyodideRunner,
  type WorkerLike,
} from '@/lib/client/pyodideRunner'
import { eventTracker } from '@/lib/client/eventTracker'
import { PythonRunner } from '@/components/learn/PythonRunner'
import { processEventsBatch } from '@/lib/server/events-service'
import type { PyodideWorkerRequest, PyodideWorkerResponse } from '@/types'

vi.mock('server-only', () => ({}))

class MockWorker implements WorkerLike {
  terminated = false
  posted: PyodideWorkerRequest[] = []
  private messageListeners = new Set<(event: MessageEvent<PyodideWorkerResponse>) => void>()
  private errorListeners = new Set<(event: ErrorEvent) => void>()

  postMessage(message: PyodideWorkerRequest) {
    this.posted.push(message)
  }

  terminate() {
    this.terminated = true
  }

  addEventListener(
    type: 'message' | 'error',
    listener: (event: MessageEvent<PyodideWorkerResponse> | ErrorEvent) => void
  ) {
    if (type === 'message') {
      this.messageListeners.add(listener as (event: MessageEvent<PyodideWorkerResponse>) => void)
    } else {
      this.errorListeners.add(listener as (event: ErrorEvent) => void)
    }
  }

  removeEventListener(
    type: 'message' | 'error',
    listener: (event: MessageEvent<PyodideWorkerResponse> | ErrorEvent) => void
  ) {
    if (type === 'message') {
      this.messageListeners.delete(listener as (event: MessageEvent<PyodideWorkerResponse>) => void)
    } else {
      this.errorListeners.delete(listener as (event: ErrorEvent) => void)
    }
  }

  emitMessage(data: PyodideWorkerResponse) {
    const evt = { data } as MessageEvent<PyodideWorkerResponse>
    for (const listener of Array.from(this.messageListeners)) {
      listener(evt)
    }
  }
}

beforeEach(() => {
  eventTracker.clear()
  eventTracker.stop()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('createPyodideRunner lazy initialization, messages, and 5s timeout', () => {
  it('lazily creates worker on first run, reports download status, and returns stdout/stderr/elapsedMs', async () => {
    const workers: MockWorker[] = []
    const registerSw = vi.fn(async () => null)

    const runner = createPyodideRunner({
      createWorker: () => {
        const w = new MockWorker()
        workers.push(w)
        return w
      },
      onServiceWorkerRegister: registerSw,
    })

    // Lazy: worker does not exist before first Run click
    expect(runner.isWorkerActive()).toBe(false)
    expect(workers).toHaveLength(0)

    const statuses: string[] = []
    const runPromise = runner.run('print(1 + 1)', (s) => {
      statuses.push(`${s.stage}:${s.approxDownloadSizeMb}`)
    })

    expect(runner.isWorkerActive()).toBe(true)
    expect(registerSw).toHaveBeenCalledTimes(1)
    expect(workers).toHaveLength(1)

    const req = workers[0]!.posted[0]!
    expect(req.type).toBe('run')
    expect(req.code).toBe('print(1 + 1)')

    workers[0]!.emitMessage({
      type: 'status',
      id: req.id,
      stage: 'loading-numpy',
      approxDownloadSizeMb: 18,
    })
    workers[0]!.emitMessage({
      type: 'status',
      id: req.id,
      stage: 'running',
      approxDownloadSizeMb: 18,
    })
    workers[0]!.emitMessage({
      type: 'result',
      id: req.id,
      stdout: '2',
      stderr: '',
      elapsedMs: 12.4,
    })

    const result = await runPromise
    expect(result).toEqual({ stdout: '2', stderr: '', elapsedMs: 12.4, timedOut: false })
    expect(statuses).toContain('loading-runtime:18')
    expect(statuses).toContain('loading-numpy:18')
    expect(statuses).toContain('running:18')

    // Second run reuses existing worker
    const run2 = runner.run('print(3)')
    expect(workers).toHaveLength(1)
    const req2 = workers[0]!.posted[1]!
    workers[0]!.emitMessage({ type: 'result', id: req2.id, stdout: '3', stderr: '', elapsedMs: 1 })
    expect((await run2).stdout).toBe('3')

    runner.dispose()
  })

  it('enforces a 5-second execution timeout by terminating and recreating the worker', async () => {
    vi.useFakeTimers()
    const workers: MockWorker[] = []

    const runner = createPyodideRunner({
      createWorker: () => {
        const w = new MockWorker()
        workers.push(w)
        return w
      },
      onServiceWorkerRegister: async () => null,
    })

    const hangPromise = runner.run('while True:\n  pass')
    const firstWorker = workers[0]!
    const req = firstWorker.posted[0]!

    // Worker enters running stage -> 5s timeout starts
    firstWorker.emitMessage({
      type: 'status',
      id: req.id,
      stage: 'running',
      approxDownloadSizeMb: 18,
    })

    await vi.advanceTimersByTimeAsync(4_900)
    expect(firstWorker.terminated).toBe(false)

    await vi.advanceTimersByTimeAsync(100)
    const timeoutResult = await hangPromise

    expect(firstWorker.terminated).toBe(true)
    expect(workers).toHaveLength(2)
    expect(workers[1]!.terminated).toBe(false)
    expect(timeoutResult.timedOut).toBe(true)
    expect(timeoutResult.stderr).toContain('5s')

    // Recreated worker can run new code immediately
    const recoverPromise = runner.run('print("ok")')
    const secondWorker = workers[1]!
    const req2 = secondWorker.posted[0]!
    secondWorker.emitMessage({
      type: 'result',
      id: req2.id,
      stdout: 'ok',
      stderr: '',
      elapsedMs: 2.5,
    })
    expect((await recoverPromise).stdout).toBe('ok')

    runner.dispose()
  })

  it('provides a service worker caching Pyodide assets only', () => {
    const swSource = readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf-8')
    expect(swSource).toContain('backprop-pyodide-v1')
    expect(swSource).toContain('/pyodide/')
    expect(swSource).toContain('caches.open')
  })
})

describe('PythonRunner component UI, CodeMirror 6, and events', () => {
  it('renders CodeMirror editor, Run/Reset/Copy, loading download size, and browser-only note', async () => {
    const trackSpy = vi.spyOn(eventTracker, 'track')
    const writeTextMock = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    })

    let resolveRun!: (val: {
      stdout: string
      stderr: string
      elapsedMs: number
      timedOut: boolean
    }) => void

    const mockRunner: PyodideRunner = {
      run: vi.fn((_code, onStatus) => {
        onStatus?.({ stage: 'loading-runtime', approxDownloadSizeMb: 18 })
        return new Promise((resolve) => {
          resolveRun = resolve
        })
      }),
      dispose: vi.fn(),
      isWorkerActive: () => true,
    }

    render(
      <PythonRunner
        formulaId="cross-entropy"
        initialCode={'import numpy as np\nprint(42)'}
        runner={mockRunner}
      />
    )

    expect(screen.getByTestId('python-code-editor')).toBeTruthy()
    expect(screen.getByTestId('browser-only-note').textContent).toContain(
      'CODE RUNS ONLY IN YOUR BROWSER'
    )

    // Copy button copies current code
    fireEvent.click(screen.getByTestId('python-copy-btn'))
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('import numpy as np\nprint(42)')
    })

    // First Run emits snippet_run and shows ~18 MB loading banner
    fireEvent.click(screen.getByTestId('python-run-btn'))
    expect(screen.getByTestId('pyodide-loading-banner').textContent).toContain('~18 MB')
    expect(trackSpy).toHaveBeenCalledWith('snippet_run', 'cross-entropy', { edited: false })

    // Complete run and check output
    await act(async () => {
      resolveRun({ stdout: '42', stderr: '', elapsedMs: 9.5, timedOut: false })
    })

    expect(screen.getByTestId('python-stdout').textContent).toBe('42')
    expect(screen.getByTestId('python-elapsed').textContent).toContain('9.5 MS')

    // Second Run does NOT emit duplicate snippet_run
    await act(async () => {
      fireEvent.click(screen.getByTestId('python-run-btn'))
      resolveRun({ stdout: '42', stderr: '', elapsedMs: 1.2, timedOut: false })
    })
    const snippetRunCalls = trackSpy.mock.calls.filter((c) => c[0] === 'snippet_run')
    expect(snippetRunCalls).toHaveLength(1)
  })
})

describe('Server snippet_run progress upgrade', () => {
  it('upgrades progress to practiced only when status is unseen or read', async () => {
    const inCalls: Array<[string, string[]]> = []
    const eventsUpsert = vi.fn(async () => ({ error: null }))
    const progressUpsert = vi.fn(() => ({
      select: vi.fn(async () => ({ data: [], error: null })),
    }))
    const progressUpdate = vi.fn(() => {
      const chain = {
        eq: () => chain,
        in: (col: string, vals: string[]) => {
          inCalls.push([col, vals])
          return chain
        },
        select: vi.fn(async () => ({ data: [{ formula_id: 'cross-entropy' }], error: null })),
      }
      return chain
    })

    const adminMock = {
      from: (table: string) => {
        if (table === 'events') return { upsert: eventsUpsert }
        if (table === 'progress') {
          return {
            upsert: progressUpsert,
            update: progressUpdate,
            select: () => ({
              eq: async () => ({
                data: [{ formula_id: 'cross-entropy', status: 'practiced', first_read_at: null }],
                error: null,
              }),
            }),
          }
        }
        if (table === 'profiles' || table === 'streaks') {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
            upsert: async () => ({ error: null }),
          }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({ eq: async () => ({ data: [], error: null }) }),
            upsert: () => ({ select: async () => ({ data: [], error: null }) }),
          }
        }
        if (table === 'badges') {
          return { upsert: async () => ({ error: null }) }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    }

    const res = await processEventsBatch(
      {
        events: [
          {
            client_event_id: '33333333-3333-4333-8333-333333333333',
            type: 'snippet_run',
            formula_id: 'cross-entropy',
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-1' }),
        getAdminClient: () => adminMock as never,
      }
    )

    expect(res.status).toBe(200)
    expect(res.body.markedPracticed).toEqual(['cross-entropy'])
    expect(inCalls).toContainEqual(['status', ['unseen', 'read']])
  })
})
