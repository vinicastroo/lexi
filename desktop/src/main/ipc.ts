import { ipcMain, shell, type BrowserWindow } from 'electron'
import { CHANNELS } from '../preload/channels'
import type { LexiRuntimeConfig } from '../preload/index.d'
import type { EngineManager } from './engine'
import { isAllowedExternalUrl, isTrustedSender } from './security'

export interface IpcOptions {
  engine: EngineManager
  version: string
  platform: NodeJS.Platform
  devOrigin?: string
  windows: () => BrowserWindow[]
}

function bridgePlatform(platform: NodeJS.Platform): LexiRuntimeConfig['platform'] {
  return platform === 'win32' || platform === 'darwin' ? platform : 'linux'
}

/** Registers the bridge handlers and pushes engine status changes to every window. */
export function registerIpc({
  engine,
  version,
  platform,
  devOrigin,
  windows,
}: IpcOptions): () => void {
  const guard = (event: Electron.IpcMainInvokeEvent): void => {
    if (!isTrustedSender(event.senderFrame?.url, devOrigin)) {
      throw new Error('Untrusted IPC sender')
    }
  }

  ipcMain.handle(CHANNELS.getConfig, async (event): Promise<LexiRuntimeConfig> => {
    guard(event)
    const connection = engine.getConnection() ?? (await engine.whenConfigured())
    return { ...connection, version, platform: bridgePlatform(platform) }
  })
  ipcMain.handle(CHANNELS.getEngineStatus, (event) => {
    guard(event)
    return engine.getStatus()
  })
  ipcMain.handle(CHANNELS.restartEngine, async (event) => {
    guard(event)
    await engine.restart()
  })
  ipcMain.handle(CHANNELS.openExternal, async (event, url: unknown) => {
    guard(event)
    if (!isAllowedExternalUrl(url)) throw new Error('Only http(s) links can be opened')
    await shell.openExternal(url)
  })

  const unsubscribe = engine.onStatus((status) => {
    for (const win of windows()) {
      if (!win.isDestroyed()) win.webContents.send(CHANNELS.engineStatus, status)
    }
  })

  return () => {
    unsubscribe()
    for (const channel of [
      CHANNELS.getConfig,
      CHANNELS.getEngineStatus,
      CHANNELS.restartEngine,
      CHANNELS.openExternal,
    ]) {
      ipcMain.removeHandler(channel)
    }
  }
}
