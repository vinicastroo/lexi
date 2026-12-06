import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHANNELS } from '../preload/channels'
import type { EngineManager, EngineStatus } from './engine'

type Handler = (event: unknown, ...args: unknown[]) => unknown
const handlers = new Map<string, Handler>()
const openExternal = vi.fn()

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, handler: Handler) => handlers.set(channel, handler),
    removeHandler: (channel: string) => handlers.delete(channel),
  },
  shell: { openExternal: (...args: unknown[]) => openExternal(...args) },
}))

const { registerIpc } = await import('./ipc')

const trusted = { senderFrame: { url: 'app://lexi/' } }
const untrusted = { senderFrame: { url: 'https://evil.example/' } }

function fakeEngine() {
  let listener: ((status: EngineStatus) => void) | undefined
  const engine = {
    getConnection: vi.fn(() => ({ apiBaseUrl: 'http://127.0.0.1:4321', apiToken: 'tok' })),
    whenConfigured: vi.fn(),
    getStatus: vi.fn((): EngineStatus => ({ state: 'ready' })),
    restart: vi.fn(async () => ({ state: 'ready' })),
    onStatus: vi.fn((l: (status: EngineStatus) => void) => {
      listener = l
      return () => (listener = undefined)
    }),
  }
  return {
    engine: engine as unknown as EngineManager,
    mocks: engine,
    emit: (s: EngineStatus) => listener?.(s),
  }
}

function setup(platform: NodeJS.Platform = 'win32') {
  const { engine, mocks, emit } = fakeEngine()
  const send = vi.fn()
  const destroyed = { isDestroyed: () => true, webContents: { send: vi.fn() } }
  const alive = { isDestroyed: () => false, webContents: { send } }
  const dispose = registerIpc({
    engine,
    version: '1.2.3',
    platform,
    windows: () => [alive, destroyed] as never,
  })
  return { mocks, emit, send, destroyed, dispose }
}

beforeEach(() => {
  handlers.clear()
  openExternal.mockReset()
})

describe('registerIpc', () => {
  it('answers getConfig with the connection, version and platform', async () => {
    setup('win32')
    await expect(handlers.get(CHANNELS.getConfig)!(trusted)).resolves.toEqual({
      apiBaseUrl: 'http://127.0.0.1:4321',
      apiToken: 'tok',
      version: '1.2.3',
      platform: 'win32',
    })
  })

  it('maps unknown platforms to linux and waits for the connection when it is not ready yet', async () => {
    const { mocks } = setup('freebsd')
    mocks.getConnection.mockReturnValue(null as never)
    mocks.whenConfigured.mockResolvedValue({ apiBaseUrl: 'http://127.0.0.1:9', apiToken: 't' })
    await expect(handlers.get(CHANNELS.getConfig)!(trusted)).resolves.toMatchObject({
      apiBaseUrl: 'http://127.0.0.1:9',
      platform: 'linux',
    })
  })

  it('returns the current engine status and restarts on request', async () => {
    const { mocks } = setup()
    expect(handlers.get(CHANNELS.getEngineStatus)!(trusted)).toEqual({ state: 'ready' })
    await handlers.get(CHANNELS.restartEngine)!(trusted)
    expect(mocks.restart).toHaveBeenCalledOnce()
  })

  it('opens http(s) links only', async () => {
    setup()
    const open = handlers.get(CHANNELS.openExternal)!
    await open(trusted, 'https://example.com/a')
    expect(openExternal).toHaveBeenCalledWith('https://example.com/a')
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 42, undefined]) {
      await expect(open(trusted, bad)).rejects.toThrow('Only http(s) links')
    }
    expect(openExternal).toHaveBeenCalledOnce()
  })

  it('rejects every call from a sender outside the app origin', async () => {
    const { mocks } = setup()
    const call = async (channel: string, event: unknown) =>
      handlers.get(channel)!(event, 'https://example.com')
    for (const channel of [
      CHANNELS.getConfig,
      CHANNELS.getEngineStatus,
      CHANNELS.restartEngine,
      CHANNELS.openExternal,
    ]) {
      await expect(call(channel, untrusted)).rejects.toThrow('Untrusted IPC sender')
    }
    await expect(call(CHANNELS.getEngineStatus, { senderFrame: null })).rejects.toThrow()
    expect(mocks.restart).not.toHaveBeenCalled()
    expect(openExternal).not.toHaveBeenCalled()
  })

  it('pushes engine status to live windows only', () => {
    const { emit, send, destroyed } = setup()
    emit({ state: 'starting' })
    expect(send).toHaveBeenCalledWith(CHANNELS.engineStatus, { state: 'starting' })
    expect(destroyed.webContents.send).not.toHaveBeenCalled()
  })

  it('removes its handlers and subscription on dispose', () => {
    const { emit, send, dispose } = setup()
    dispose()
    expect(handlers.size).toBe(0)
    emit({ state: 'ready' })
    expect(send).not.toHaveBeenCalled()
  })
})
