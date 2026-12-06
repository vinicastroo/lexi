import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  options: undefined as Record<string, unknown> | undefined,
  win: undefined as Record<string, ReturnType<typeof vi.fn>> | undefined,
  dark: false,
  openExternal: vi.fn(),
}))

vi.mock('electron', () => ({
  BrowserWindow: class {
    constructor(options: Record<string, unknown>) {
      state.options = options
      state.win = {
        once: vi.fn(),
        show: vi.fn(),
        loadURL: vi.fn().mockResolvedValue(undefined),
        setBackgroundColor: vi.fn(),
      }
      return state.win as never
    }
  },
  nativeTheme: {
    get shouldUseDarkColors() {
      return state.dark
    },
    on: vi.fn(),
  },
  shell: { openExternal: state.openExternal },
}))

const {
  BACKGROUND_DARK,
  BACKGROUND_LIGHT,
  backgroundColor,
  createMainWindow,
  lockDownWebContents,
} = await import('./window')

beforeEach(() => {
  state.dark = false
  state.openExternal.mockReset()
})

describe('createMainWindow', () => {
  it('creates a hidden, sandboxed, isolated 1280x800 window and loads the app origin', () => {
    createMainWindow({ preloadPath: '/p/index.js' })
    expect(state.options).toMatchObject({
      width: 1280,
      height: 800,
      minWidth: 960,
      minHeight: 640,
      show: false,
      backgroundColor: BACKGROUND_LIGHT,
      webPreferences: {
        preload: '/p/index.js',
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    })
    expect(state.win!.loadURL).toHaveBeenCalledWith('app://lexi/')
  })

  it('shows the window only once it is ready to show', () => {
    createMainWindow({ preloadPath: '/p/index.js' })
    const [event, callback] = state.win!.once!.mock.calls[0] as [string, () => void]
    expect(event).toBe('ready-to-show')
    expect(state.win!.show).not.toHaveBeenCalled()
    callback()
    expect(state.win!.show).toHaveBeenCalled()
  })

  it('uses the dev server URL when given, and the dark background in dark mode', () => {
    state.dark = true
    createMainWindow({ preloadPath: '/p', devServerUrl: 'http://localhost:5173' })
    expect(state.options?.backgroundColor).toBe(BACKGROUND_DARK)
    expect(backgroundColor()).toBe(BACKGROUND_DARK)
    expect(state.win!.loadURL).toHaveBeenCalledWith('http://localhost:5173')
  })
})

describe('lockDownWebContents', () => {
  function contents() {
    const listeners = new Map<
      string,
      (event: { preventDefault: () => void }, url: string) => void
    >()
    let openHandler!: (details: { url: string }) => { action: string }
    const fake = {
      setWindowOpenHandler: (handler: typeof openHandler) => (openHandler = handler),
      on: (event: string, listener: never) => listeners.set(event, listener),
    }
    lockDownWebContents(fake as never, 'http://localhost:5173')
    return { listeners, open: (url: string) => openHandler({ url }) }
  }

  it('denies window.open and sends http(s) links to the system browser', () => {
    const { open } = contents()
    expect(open('https://example.com')).toEqual({ action: 'deny' })
    expect(state.openExternal).toHaveBeenCalledWith('https://example.com')
    expect(open('file:///etc/passwd')).toEqual({ action: 'deny' })
    expect(open('javascript:alert(1)')).toEqual({ action: 'deny' })
    expect(state.openExternal).toHaveBeenCalledOnce()
  })

  it('blocks navigation away from the app origin', () => {
    const { listeners } = contents()
    const navigate = listeners.get('will-navigate')!
    const blocked = { preventDefault: vi.fn() }
    navigate(blocked, 'https://evil.example/')
    expect(blocked.preventDefault).toHaveBeenCalled()
    expect(state.openExternal).toHaveBeenCalledWith('https://evil.example/')

    const local = { preventDefault: vi.fn() }
    navigate(local, 'app://lexi/#/decks')
    navigate(local, 'http://localhost:5173/#/decks')
    expect(local.preventDefault).not.toHaveBeenCalled()

    const scheme = { preventDefault: vi.fn() }
    navigate(scheme, 'file:///C:/Windows/win.ini')
    expect(scheme.preventDefault).toHaveBeenCalled()
    expect(state.openExternal).toHaveBeenCalledOnce()
  })

  it('never lets a webview attach', () => {
    const { listeners } = contents()
    const event = { preventDefault: vi.fn() }
    listeners.get('will-attach-webview')!(event, '')
    expect(event.preventDefault).toHaveBeenCalled()
  })
})
