import type { LexiRuntimeConfig } from '../../../preload/index.d'

export type RuntimeConfig = LexiRuntimeConfig

const DEFAULT_API_URL = 'http://127.0.0.1:8765'

/** True when running inside Electron (the preload bridge exists). */
export function isDesktop(): boolean {
  return typeof window !== 'undefined' && window.lexi !== undefined
}

function detectPlatform(): RuntimeConfig['platform'] {
  const nav = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/Windows/i.test(nav)) return 'win32'
  if (/Mac/i.test(nav)) return 'darwin'
  return 'linux'
}

let current: RuntimeConfig | null = null

/**
 * Where the API lives. Electron: asked from the main process through the
 * bridge. Browser-only mode: `VITE_API_URL` / `VITE_API_TOKEN`.
 */
export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  if (window.lexi) {
    current = await window.lexi.getConfig()
  } else {
    current = {
      apiBaseUrl: (import.meta.env.VITE_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, ''),
      apiToken: import.meta.env.VITE_API_TOKEN ?? '',
      version: import.meta.env.VITE_APP_VERSION ?? 'web',
      platform: detectPlatform(),
    }
  }
  return current
}

/** The config resolved by `getRuntimeConfig()`; a safe default before that. */
export function getRuntime(): RuntimeConfig {
  return (
    current ?? {
      apiBaseUrl: DEFAULT_API_URL,
      apiToken: '',
      version: 'web',
      platform: detectPlatform(),
    }
  )
}

/** Test helper: forget the cached config. */
export function resetRuntimeForTests(): void {
  current = null
}

/** Opens a link in the system browser (Electron) or a new tab (browser). */
export async function openExternal(url: string): Promise<void> {
  if (window.lexi) {
    await window.lexi.openExternal(url)
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
