import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getRuntime,
  getRuntimeConfig,
  isDesktop,
  openExternal,
  resetRuntimeForTests,
} from './runtime'

afterEach(() => {
  delete window.lexi
  resetRuntimeForTests()
  vi.unstubAllEnvs()
})

describe('runtime config', () => {
  it('uses the bridge in Electron', async () => {
    const config = {
      apiBaseUrl: 'http://127.0.0.1:5000',
      apiToken: 'abc',
      version: '1.2.3',
      platform: 'win32' as const,
    }
    window.lexi = {
      getConfig: vi.fn().mockResolvedValue(config),
      onEngineStatus: vi.fn(),
      restartEngine: vi.fn(),
      openExternal: vi.fn(),
    }
    expect(isDesktop()).toBe(true)
    await expect(getRuntimeConfig()).resolves.toEqual(config)
    expect(getRuntime()).toEqual(config)
  })

  it('reads the env in browser-only mode, with defaults', async () => {
    expect(isDesktop()).toBe(false)
    const config = await getRuntimeConfig()
    expect(config.apiBaseUrl).toBe('http://127.0.0.1:8765')
    expect(config.apiToken).toBe('')
    expect(['win32', 'darwin', 'linux']).toContain(config.platform)
  })

  it('honours VITE_API_URL and VITE_API_TOKEN and trims the trailing slash', async () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:9000/')
    vi.stubEnv('VITE_API_TOKEN', 'secret')
    const config = await getRuntimeConfig()
    expect(config.apiBaseUrl).toBe('http://localhost:9000')
    expect(config.apiToken).toBe('secret')
  })

  it('has a safe default before it is loaded', () => {
    expect(getRuntime().apiBaseUrl).toBe('http://127.0.0.1:8765')
  })
})

describe('openExternal', () => {
  it('goes through the bridge in Electron', async () => {
    const open = vi.fn().mockResolvedValue(undefined)
    window.lexi = {
      getConfig: vi.fn(),
      onEngineStatus: vi.fn(),
      restartEngine: vi.fn(),
      openExternal: open,
    }
    await openExternal('https://example.com')
    expect(open).toHaveBeenCalledWith('https://example.com')
  })

  it('opens a new tab in the browser', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    await openExternal('https://example.com')
    expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer')
  })
})
