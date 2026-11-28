export type PyodideStatusStage = 'loading-runtime' | 'loading-numpy' | 'running'

export interface PyodideRunRequest {
  type: 'run'
  id: string
  code: string
}

export interface PyodideStatusMessage {
  type: 'status'
  id: string
  stage: PyodideStatusStage
  approxDownloadSizeMb: number
}

export interface PyodideResultMessage {
  type: 'result'
  id: string
  stdout: string
  stderr: string
  elapsedMs: number
}

export type PyodideWorkerRequest = PyodideRunRequest
export type PyodideWorkerResponse = PyodideStatusMessage | PyodideResultMessage
