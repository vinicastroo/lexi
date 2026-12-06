import { existsSync } from 'node:fs'
import path from 'node:path'
import { BrowserWindow, nativeTheme, shell } from 'electron'
import { APP_ORIGIN, isAllowedExternalUrl, shouldBlockNavigation } from './security'

/** Matches `--color-bg` in tokens.css (light and dark) so the first paint has no flash. */
export const BACKGROUND_LIGHT = '#faf8f5'
export const BACKGROUND_DARK = '#121114'

export interface WindowOptions {
  preloadPath: string
  /** Vite dev server URL, honoured only when the app is not packaged. */
  devServerUrl?: string
  iconPath?: string
}

export function backgroundColor(): string {
  return nativeTheme.shouldUseDarkColors ? BACKGROUND_DARK : BACKGROUND_LIGHT
}

export function createMainWindow(options: WindowOptions): BrowserWindow {
  const icon = options.iconPath && existsSync(options.iconPath) ? options.iconPath : undefined
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'Lexi',
    backgroundColor: backgroundColor(),
    autoHideMenuBar: true,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: options.preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  })

  win.once('ready-to-show', () => win.show())
  nativeTheme.on('updated', () => win.setBackgroundColor(backgroundColor()))

  void win.loadURL(options.devServerUrl ?? `${APP_ORIGIN}/`)
  return win
}

/** Hardening applied to every web contents the app ever creates. */
export function lockDownWebContents(contents: Electron.WebContents, devOrigin?: string): void {
  contents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (!shouldBlockNavigation(url, devOrigin)) return
    event.preventDefault()
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
}

export function defaultIconPath(appPath: string): string {
  return path.join(appPath, 'build', 'icon.png')
}
