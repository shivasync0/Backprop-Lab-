import type {
  PyodideStatusMessage,
  PyodideStatusStage,
  PyodideWorkerRequest,
  PyodideWorkerResponse,
} from '@/types'
import { registerPyodideServiceWorker } from './registerServiceWorker'

export const PYODIDE_EXECUTION_TIMEOUT_MS = 5_000
export const APPROX_PYODIDE_DOWNLOAD_MB = 18

export interface PythonRunResult {
  stdout: string
  stderr: string
  elapsedMs: number
  timedOut: boolean
}

export interface WorkerLike {
  postMessage: (message: PyodideWorkerRequest) => void
  terminate: () => void
  addEventListener: (
    type: 'message' | 'error',
    listener: (event: MessageEvent<PyodideWorkerResponse> | ErrorEvent) => void
  ) => void
  removeEventListener: (
    type: 'message' | 'error',
    listener: (event: MessageEvent<PyodideWorkerResponse> | ErrorEvent) => void
  ) => void
}

export interface PyodideRunnerOptions {
  timeoutMs?: number
  createWorker?: () => WorkerLike
  onServiceWorkerRegister?: () => Promise<unknown>
}

export interface PyodideRunner {
  run: (
    code: string,
    onStatus?: (status: { stage: PyodideStatusStage; approxDownloadSizeMb: number }) => void
  ) => Promise<PythonRunResult>
  dispose: () => void
  isWorkerActive: () => boolean
}

function defaultCreateWorker(): WorkerLike {
  return new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike
}

function nextRequestId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID()
  }
  return `py-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/**
 * Manages a lazy Pyodide Web Worker, enforces a 5-second execution timeout
 * by terminating and recreating the worker, and returns stdout, stderr, and elapsedMs.
 */
export function createPyodideRunner(options: PyodideRunnerOptions = {}): PyodideRunner {
  const timeoutMs = options.timeoutMs ?? PYODIDE_EXECUTION_TIMEOUT_MS
  const workerFactory = options.createWorker ?? defaultCreateWorker
  const registerSw = options.onServiceWorkerRegister ?? registerPyodideServiceWorker

  let worker: WorkerLike | null = null
  let runtimeReady = false
  let running = false

  function ensureWorker(): WorkerLike {
    if (!worker) {
      worker = workerFactory()
      runtimeReady = false
    }
    return worker
  }

  function recreateWorker(): void {
    if (worker) {
      worker.terminate()
      worker = null
    }
    runtimeReady = false
    worker = workerFactory()
  }

  function dispose(): void {
    if (worker) {
      worker.terminate()
      worker = null
    }
    runtimeReady = false
    running = false
  }

  async function run(
    code: string,
    onStatus?: (status: { stage: PyodideStatusStage; approxDownloadSizeMb: number }) => void
  ): Promise<PythonRunResult> {
    if (running) {
      return {
        stdout: '',
        stderr: 'A Python snippet is already executing.',
        elapsedMs: 0,
        timedOut: false,
      }
    }

    running = true
    void registerSw()

    const currentWorker = ensureWorker()
    const requestId = nextRequestId()

    return new Promise<PythonRunResult>((resolve) => {
      let settled = false
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null

      function cleanup() {
        if (timeoutHandle !== null) {
          clearTimeout(timeoutHandle)
          timeoutHandle = null
        }
        currentWorker.removeEventListener('message', handleMessage as EventListener)
        currentWorker.removeEventListener('error', handleError as EventListener)
        running = false
      }

      function armTimeout() {
        if (timeoutHandle !== null) return
        timeoutHandle = setTimeout(() => {
          if (settled) return
          settled = true
          cleanup()
          recreateWorker()
          resolve({
            stdout: '',
            stderr: `Execution timed out after ${timeoutMs / 1000}s. Worker terminated and recreated.`,
            elapsedMs: timeoutMs,
            timedOut: true,
          })
        }, timeoutMs)
      }

      function handleMessage(event: MessageEvent<PyodideWorkerResponse>) {
        const msg = event.data
        if (!msg || msg.id !== requestId) return

        if (msg.type === 'status') {
          const statusMsg = msg as PyodideStatusMessage
          onStatus?.({
            stage: statusMsg.stage,
            approxDownloadSizeMb: statusMsg.approxDownloadSizeMb,
          })
          if (statusMsg.stage === 'running') {
            runtimeReady = true
            armTimeout()
          }
          return
        }

        if (msg.type === 'result') {
          if (settled) return
          settled = true
          runtimeReady = true
          cleanup()
          resolve({
            stdout: msg.stdout,
            stderr: msg.stderr,
            elapsedMs: msg.elapsedMs,
            timedOut: false,
          })
        }
      }

      function handleError(event: ErrorEvent) {
        if (settled) return
        settled = true
        cleanup()
        recreateWorker()
        resolve({
          stdout: '',
          stderr: event.message || 'Pyodide Web Worker crashed and was recreated.',
          elapsedMs: 0,
          timedOut: false,
        })
      }

      currentWorker.addEventListener('message', handleMessage as EventListener)
      currentWorker.addEventListener('error', handleError as EventListener)

      if (runtimeReady) {
        onStatus?.({ stage: 'running', approxDownloadSizeMb: APPROX_PYODIDE_DOWNLOAD_MB })
        armTimeout()
      } else {
        onStatus?.({
          stage: 'loading-runtime',
          approxDownloadSizeMb: APPROX_PYODIDE_DOWNLOAD_MB,
        })
      }

      currentWorker.postMessage({
        type: 'run',
        id: requestId,
        code,
      })
    })
  }

  return {
    run,
    dispose,
    isWorkerActive: () => worker !== null,
  }
}
