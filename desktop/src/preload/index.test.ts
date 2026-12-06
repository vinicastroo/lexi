import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHANNELS } from './channels'

type Handler = (event: unknown, status: unknown) => void

const exposed: Record<string, unknown> = {}
const listeners = new Map<string, Handler>()
const invoke = vi.fn()

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (name: string, api: unknown) => (exposed[name] = api) },
  ipcRenderer: {
    invoke: (...args: unknown[]) => invoke(...args),
    on: (channel: string, handler: Handler) => listeners.set(channel, handler),
    removeListener: (channel: string) => listeners.delete(channel),
  },
}))

await import('./index')
const bridge = exposed.lexi as import('./index.d').LexiBridge

beforeEach(() => {
  invoke.mockReset()
  listeners.clear()
})

describe('preload bridge', () => {
  it('exposes exactly the LexiBridge methods', () => {
    expect(Object.keys(bridge).sort()).toEqual([
      'getConfig',
      'onEngineStatus',
      'openExternal',
      'restartEngine',
    ])
  })

  it('forwards calls over the dedicated channels', async () => {
    invoke.mockResolvedValue('result')
    await expect(bridge.getConfig()).resolves.toBe('result')
    await bridge.restartEngine()
    await bridge.openExternal('https://example.com')
    expect(invoke).toHaveBeenCalledWith(CHANNELS.getConfig)
    expect(invoke).toHaveBeenCalledWith(CHANNELS.restartEngine)
    expect(invoke).toHaveBeenCalledWith(CHANNELS.openExternal, 'https://example.com')
  })

  it('delivers the current status to a late subscriber', async () => {
    invoke.mockResolvedValue({ state: 'ready' })
    const listener = vi.fn()
    bridge.onEngineStatus(listener)
    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith({ state: 'ready' }))
  })

  it('forwards pushed statuses and does not let a stale snapshot overwrite them', async () => {
    let resolveSnapshot!: (value: unknown) => void
    invoke.mockReturnValue(new Promise((resolve) => (resolveSnapshot = resolve)))
    const listener = vi.fn()
    bridge.onEngineStatus(listener)

    listeners.get(CHANNELS.engineStatus)!({}, { state: 'ready' })
    resolveSnapshot({ state: 'starting' })
    await Promise.resolve()
    await Promise.resolve()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith({ state: 'ready' })
  })

  it('unsubscribes', () => {
    invoke.mockResolvedValue({ state: 'starting' })
    const unsubscribe = bridge.onEngineStatus(vi.fn())
    expect(listeners.has(CHANNELS.engineStatus)).toBe(true)
    unsubscribe()
    expect(listeners.has(CHANNELS.engineStatus)).toBe(false)
  })
})
