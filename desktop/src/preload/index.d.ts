/**
 * The bridge the preload script exposes on `window.lexi` (contract shared by
 * main, preload and renderer; see docs/PLAN.md §4). Absent in browser-only mode.
 */
export interface LexiRuntimeConfig {
  /** Base URL of the local API, e.g. http://127.0.0.1:53817 */
  apiBaseUrl: string
  /** Bearer token for every API request. */
  apiToken: string
  /** App version from package.json. */
  version: string
  platform: 'win32' | 'darwin' | 'linux'
}

export type EngineStatus =
  | { state: 'starting' }
  | { state: 'ready' }
  | { state: 'failed'; message: string; details: string }

export interface LexiBridge {
  getConfig(): Promise<LexiRuntimeConfig>
  /** Engine lifecycle events from the main process. Returns an unsubscribe function. */
  onEngineStatus(listener: (status: EngineStatus) => void): () => void
  restartEngine(): Promise<void>
  /** Opens a URL in the system browser (http/https only). */
  openExternal(url: string): Promise<void>
}

declare global {
  interface Window {
    lexi?: LexiBridge
  }
}
