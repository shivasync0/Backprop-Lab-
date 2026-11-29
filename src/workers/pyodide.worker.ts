import type { PyodideWorkerRequest, PyodideWorkerResponse } from '@/types'

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
const PYODIDE_ENTRY_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`
const APPROX_DOWNLOAD_MB = 18

interface PyodideInstance {
  loadPackage: (names: string | string[]) => Promise<void>
  setStdout: (options: { batched: (line: string) => void }) => void
  setStderr: (options: { batched: (line: string) => void }) => void
  runPythonAsync: (code: string) => Promise<unknown>
}

interface WorkerGlobalScopeLike {
  postMessage: (message: PyodideWorkerResponse) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<PyodideWorkerRequest>) => void
  ) => void
}

const workerScope = self as unknown as WorkerGlobalScopeLike & {
  fetch?: typeof fetch
  XMLHttpRequest?: unknown
  WebSocket?: unknown
  EventSource?: unknown
  importScripts?: (...urls: string[]) => void
}

let pyodidePromise: Promise<PyodideInstance> | null = null
let sandboxInstalled = false

function isAllowedPyodideAssetUrl(input: RequestInfo | URL): boolean {
  try {
    const raw =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const parsed = new URL(raw)
    return parsed.href.startsWith(PYODIDE_INDEX_URL)
  } catch {
    return false
  }
}

/**
 * Blocks same-origin and arbitrary network requests from user Python code so snippets
 * executed in the Web Worker can never reach API routes or transmit session cookies.
 */
function installNetworkSandbox(): void {
  if (sandboxInstalled) return
  sandboxInstalled = true

  const originalFetch = workerScope.fetch?.bind(workerScope)
  workerScope.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (originalFetch && isAllowedPyodideAssetUrl(input)) {
      return originalFetch(input, init)
    }
    return Promise.reject(new Error('Network access is disabled inside the Python sandbox'))
  }

  const blocked = function blockedNetworkApi() {
    throw new Error('Network access is disabled inside the Python sandbox')
  }

  workerScope.XMLHttpRequest = blocked
  workerScope.WebSocket = blocked
  workerScope.EventSource = blocked
  workerScope.importScripts = blocked
}

async function getOrInitPyodide(requestId: string): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      workerScope.postMessage({
        type: 'status',
        id: requestId,
        stage: 'loading-runtime',
        approxDownloadSizeMb: APPROX_DOWNLOAD_MB,
      })

      const pyodideModule = (await import(/* webpackIgnore: true */ PYODIDE_ENTRY_URL)) as {
        loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>
      }

      const pyodide = await pyodideModule.loadPyodide({ indexURL: PYODIDE_INDEX_URL })

      workerScope.postMessage({
        type: 'status',
        id: requestId,
        stage: 'loading-numpy',
        approxDownloadSizeMb: APPROX_DOWNLOAD_MB,
      })

      await pyodide.loadPackage('numpy')
      return pyodide
    })().catch((error) => {
      pyodidePromise = null
      throw error
    })
  }

  return pyodidePromise
}

workerScope.addEventListener('message', async (event: MessageEvent<PyodideWorkerRequest>) => {
  const message = event.data
  if (!message || message.type !== 'run') return

  const stdoutLines: string[] = []
  const stderrLines: string[] = []
  let startMs = performance.now()

  try {
    const pyodide = await getOrInitPyodide(message.id)
    installNetworkSandbox()

    pyodide.setStdout({
      batched: (line: string) => {
        stdoutLines.push(line)
      },
    })
    pyodide.setStderr({
      batched: (line: string) => {
        stderrLines.push(line)
      },
    })

    workerScope.postMessage({
      type: 'status',
      id: message.id,
      stage: 'running',
      approxDownloadSizeMb: APPROX_DOWNLOAD_MB,
    })

    startMs = performance.now()
    await pyodide.runPythonAsync(message.code)
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    stderrLines.push(errorMessage)
  }

  const elapsedMs = Math.max(0, Math.round((performance.now() - startMs) * 10) / 10)

  workerScope.postMessage({
    type: 'result',
    id: message.id,
    stdout: stdoutLines.join('\n'),
    stderr: stderrLines.join('\n'),
    elapsedMs,
  })
})
