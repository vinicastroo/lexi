import path from 'node:path'
import { app, BrowserWindow, Menu, session } from 'electron'
import { EngineManager } from './engine'
import { registerIpc } from './ipc'
import { createFileLogger } from './logger'
import { registerAppProtocol, registerAppScheme } from './protocol'
import { createMainWindow, defaultIconPath, lockDownWebContents } from './window'

const SMOKE_TEST = process.env.LEXI_SMOKE_TEST === '1'
const SMOKE_TIMEOUT_MS = 60_000
/** The dev server URL is only honoured for unpackaged builds. */
const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL
const devOrigin = devServerUrl ? new URL(devServerUrl).origin : undefined

registerAppScheme()

let mainWindow: BrowserWindow | null = null
let engine: EngineManager | null = null
let quitting = false

function focusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
}

function exitSmoke(code: number, message: string): void {
  console.log(`[smoke] ${message}`)
  void shutdown().then(() => app.exit(code))
}

async function shutdown(): Promise<void> {
  quitting = true
  await engine?.stop()
}

/**
 * Smoke test (CI and local): waits for the engine and the loaded window, then checks from inside
 * the renderer: an authenticated fetch to the engine (CORS between `app://lexi` and the API), the
 * CSP header, path-traversal refusal and context isolation.
 */
async function runSmokeTest(win: BrowserWindow, manager: EngineManager): Promise<void> {
  const timeout = setTimeout(() => exitSmoke(1, 'timed out'), SMOKE_TIMEOUT_MS)
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      win.webContents.once('did-finish-load', () => resolve())
      win.webContents.once('did-fail-load', (_e, code, description) =>
        reject(new Error(`window failed to load: ${description} (${code})`)),
      )
    })
    const ready = new Promise<void>((resolve, reject) => {
      const done = (status: ReturnType<EngineManager['getStatus']>) => {
        if (status.state === 'ready') resolve()
        if (status.state === 'failed') reject(new Error(`engine failed: ${status.message}`))
      }
      done(manager.getStatus())
      manager.onStatus(done)
    })
    await Promise.all([loaded, ready])
    console.log(`[smoke] engine ready, window loaded (${win.webContents.getURL()})`)

    const result = await win.webContents.executeJavaScript(`
      (async () => {
        if (!window.lexi) return { ok: false, error: 'window.lexi is missing' }
        const config = await window.lexi.getConfig()
        const health = await fetch(config.apiBaseUrl + '/api/health', {
          headers: { Authorization: 'Bearer ' + config.apiToken },
        })
        const checks = {
          cors: health.ok,
          isolated: typeof require === 'undefined' && typeof process === 'undefined',
        }
        // The app:// protocol only exists in built apps (dev serves the renderer from Vite).
        if (location.protocol === 'app:') {
          const page = await fetch('app://lexi/index.html')
          const traversal = await fetch('app://lexi/%2e%2e%2fpackage.json')
          const missing = await fetch('app://lexi/assets/missing.js')
          checks.csp = (page.headers.get('content-security-policy') ?? '').includes("default-src 'self'")
          checks.traversalRefused = traversal.status === 403
          checks.missingIs404 = missing.status === 404
        }
        return { ok: Object.values(checks).every(Boolean), checks, origin: location.origin, api: config.apiBaseUrl }
      })()
    `)
    console.log(`[smoke] renderer checks ${JSON.stringify(result)}`)
    clearTimeout(timeout)
    if (!result.ok) throw new Error('renderer checks failed')
    exitSmoke(0, 'ok')
  } catch (error) {
    clearTimeout(timeout)
    exitSmoke(1, error instanceof Error ? error.message : String(error))
  }
}

async function bootstrap(): Promise<void> {
  await app.whenReady()
  app.setAppUserModelId('dev.vinicastro.lexi')

  // Nothing in Lexi needs device permissions: deny them all.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
    callback(false),
  )
  session.defaultSession.setPermissionCheckHandler(() => false)

  const rendererRoot = path.join(__dirname, '../renderer')
  if (!devServerUrl) registerAppProtocol(rendererRoot)

  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]),
    )
  } else {
    Menu.setApplicationMenu(null)
  }

  const manager = new EngineManager({
    userDataDir: app.getPath('userData'),
    isPackaged: app.isPackaged,
    resourcesPath: process.resourcesPath,
    backendDir: path.join(app.getAppPath(), '..', 'backend'),
    log: createFileLogger(path.join(app.getPath('userData'), 'logs', 'engine.log')),
  })
  engine = manager

  registerIpc({
    engine: manager,
    version: app.getVersion(),
    platform: process.platform,
    devOrigin,
    windows: () => BrowserWindow.getAllWindows(),
  })

  // Start the engine first: it boots while the window loads.
  void manager.start()

  mainWindow = createMainWindow({
    preloadPath: path.join(__dirname, '../preload/index.js'),
    devServerUrl,
    iconPath: defaultIconPath(app.getAppPath()),
  })
  mainWindow.on('closed', () => (mainWindow = null))

  if (SMOKE_TEST) void runSmokeTest(mainWindow, manager)
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', focusMainWindow)
  app.on('web-contents-created', (_event, contents) => lockDownWebContents(contents, devOrigin))
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && engine && !quitting) {
      mainWindow = createMainWindow({
        preloadPath: path.join(__dirname, '../preload/index.js'),
        devServerUrl,
        iconPath: defaultIconPath(app.getAppPath()),
      })
    }
  })
  app.on('before-quit', (event) => {
    if (quitting || !engine) return
    event.preventDefault()
    void shutdown().then(() => app.quit())
  })
  bootstrap().catch((error) => {
    console.error('Lexi failed to start', error)
    app.exit(1)
  })
}
