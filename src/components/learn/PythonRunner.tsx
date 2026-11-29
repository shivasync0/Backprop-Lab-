'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Button } from '@/components/ui'
import { trackSnippetEdit, trackSnippetRun } from '@/lib/client/eventTracker'
import {
  APPROX_PYODIDE_DOWNLOAD_MB,
  createPyodideRunner,
  type PyodideRunner,
  type PythonRunResult,
} from '@/lib/client/pyodideRunner'
import type { PyodideStatusStage } from '@/types'
import type { CodeMirrorPythonEditorProps } from './CodeMirrorPythonEditor'

export interface PythonRunnerProps {
  formulaId: string
  initialCode: string
  runner?: PyodideRunner
}

function formatStatusLabel(stage: PyodideStatusStage | null, approxMb: number): string {
  switch (stage) {
    case 'loading-runtime':
      return `LOADING PYODIDE (~${approxMb} MB)...`
    case 'loading-numpy':
      return `INSTALLING NUMPY (~${approxMb} MB)...`
    case 'running':
      return 'RUNNING PYTHON...'
    default:
      return 'RUN PYTHON'
  }
}

/**
 * Interactive in-browser Python + NumPy runner backed by CodeMirror 6 and a lazy Pyodide Web Worker.
 */
export function PythonRunner({ formulaId, initialCode, runner }: PythonRunnerProps) {
  const [code, setCode] = useState(initialCode)
  const [statusStage, setStatusStage] = useState<PyodideStatusStage | null>(null)
  const [downloadMb, setDownloadMb] = useState(APPROX_PYODIDE_DOWNLOAD_MB)
  const [result, setResult] = useState<PythonRunResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [CodeMirrorEditor, setCodeMirrorEditor] =
    useState<ComponentType<CodeMirrorPythonEditorProps> | null>(null)
  const loadingEditorRef = useRef(false)

  function activateCodeMirror() {
    if (CodeMirrorEditor || loadingEditorRef.current) return
    loadingEditorRef.current = true
    void import('./CodeMirrorPythonEditor')
      .then((mod) => {
        setCodeMirrorEditor(() => mod.CodeMirrorPythonEditor)
      })
      .catch(() => {
        loadingEditorRef.current = false
      })
  }

  const ownedRunnerRef = useRef<PyodideRunner | null>(null)
  const hasEmittedRunRef = useRef(false)
  const hasEmittedEditRef = useRef(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setCode(initialCode)
    setResult(null)
    hasEmittedRunRef.current = false
    hasEmittedEditRef.current = false
  }, [formulaId, initialCode])

  useEffect(() => {
    return () => {
      ownedRunnerRef.current?.dispose()
      ownedRunnerRef.current = null
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  function getActiveRunner(): PyodideRunner {
    if (runner) return runner
    if (!ownedRunnerRef.current) {
      ownedRunnerRef.current = createPyodideRunner()
    }
    return ownedRunnerRef.current
  }

  function handleCodeChange(nextValue: string) {
    setCode(nextValue)
    if (!hasEmittedEditRef.current && nextValue !== initialCode) {
      hasEmittedEditRef.current = true
      trackSnippetEdit(formulaId, { length: nextValue.length })
    }
  }

  async function handleRun() {
    if (statusStage !== null) return

    if (!hasEmittedRunRef.current) {
      hasEmittedRunRef.current = true
      trackSnippetRun(formulaId, { edited: code !== initialCode })

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('backprop:formula-state', {
            detail: { formulaId, state: 'PRACTICED' },
          })
        )
      }
    }

    setStatusStage('loading-runtime')
    const activeRunner = getActiveRunner()
    const runResult = await activeRunner.run(code, (status) => {
      setStatusStage(status.stage)
      setDownloadMb(status.approxDownloadSizeMb)
    })

    setResult(runResult)
    setStatusStage(null)
  }

  function handleReset() {
    setCode(initialCode)
    setResult(null)
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  const isBusy = statusStage !== null
  const isDownloading = statusStage === 'loading-runtime' || statusStage === 'loading-numpy'

  return (
    <div data-testid="python-runner" className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-label font-bold uppercase text-ink">
          PYTHON 3 + NUMPY // LAZY WEBASSEMBLY WORKER
        </span>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            disabled={isBusy}
            data-testid="python-run-btn"
            onClick={() => void handleRun()}
          >
            {isBusy ? formatStatusLabel(statusStage, downloadMb) : 'RUN'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            data-testid="python-reset-btn"
            onClick={handleReset}
          >
            RESET
          </Button>
          <Button
            variant="secondary"
            size="sm"
            data-testid="python-copy-btn"
            onClick={() => void handleCopy()}
          >
            {copied ? 'COPIED' : 'COPY'}
          </Button>
        </div>
      </div>

      {/* Loading / approximate download size banner */}
      {isDownloading && (
        <div
          role="status"
          aria-live="polite"
          data-testid="pyodide-loading-banner"
          className="rounded-none border-3 border-border bg-yellow p-3 font-mono text-label font-bold uppercase text-on-yellow"
        >
          {statusStage === 'loading-runtime'
            ? `DOWNLOADING PYODIDE RUNTIME + NUMPY (~${downloadMb} MB FIRST TIME) — CACHED BY SERVICE WORKER`
            : `INSTALLING NUMPY PACKAGE (~${downloadMb} MB TOTAL) — ALMOST READY`}
        </div>
      )}

      {/* Lazy-loaded CodeMirror 6 Editor (accessible textarea until focused/interacted) */}
      {CodeMirrorEditor ? (
        <CodeMirrorEditor value={code} onChange={handleCodeChange} />
      ) : (
        <textarea
          data-testid="python-code-editor"
          aria-label="Python NumPy code editor"
          rows={Math.max(6, Math.min(16, code.split('\n').length + 1))}
          value={code}
          onChange={(e) => handleCodeChange(e.target.value)}
          onFocus={activateCodeMirror}
          onPointerEnter={activateCodeMirror}
          spellCheck={false}
          className="focus-ring w-full rounded-none border-3 border-border bg-paper p-3 font-mono text-sm leading-relaxed text-ink"
        />
      )}

      {/* Browser-only execution note directly under editor */}
      <p data-testid="browser-only-note" className="font-mono text-label uppercase text-ink">
        CODE RUNS ONLY IN YOUR BROWSER VIA PYODIDE WEBASSEMBLY — NOTHING IS SENT TO ANY SERVER.
      </p>

      {/* Execution Output */}
      {result && (
        <div data-testid="python-output-panel" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-3 border-border pt-3">
            <span className="font-mono text-label font-bold uppercase text-ink">OUTPUT</span>
            <span
              data-testid="python-elapsed"
              className="font-mono text-label font-bold uppercase text-ink"
            >
              {result.elapsedMs} MS {result.timedOut ? '· TIMED OUT (5S LIMIT)' : ''}
            </span>
          </div>

          {result.stdout && (
            <pre
              data-testid="python-stdout"
              className="max-w-full overflow-x-auto rounded-none border-3 border-border bg-paper p-3 font-mono text-sm text-ink"
            >
              <code>{result.stdout}</code>
            </pre>
          )}

          {result.stderr && (
            <pre
              role="alert"
              data-testid="python-stderr"
              className="max-w-full overflow-x-auto rounded-none border-3 border-border bg-red p-3 font-mono text-sm text-on-red"
            >
              <code>{result.stderr}</code>
            </pre>
          )}

          {!result.stdout && !result.stderr && (
            <p className="font-mono text-label uppercase text-ink">(NO OUTPUT PRINTED)</p>
          )}
        </div>
      )}
    </div>
  )
}
