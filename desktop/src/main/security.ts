import path from 'node:path'

/** Origin the packaged renderer is served from (see protocol.ts). */
export const APP_SCHEME = 'app'
export const APP_HOST = 'lexi'
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`

/** CSP sent with every `app://` response (docs/PLAN.md §10), plus a few hardening directives. */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "media-src 'self' https: blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' http://127.0.0.1:*",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ')

/** Only web links may leave the app; `file:`, `javascript:`, custom schemes and the like never do. */
export function isAllowedExternalUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  try {
    const url = new URL(raw)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname !== ''
  } catch {
    return false
  }
}

/** True when `raw` is on the app's own origin (`app://lexi` or the dev server origin). */
export function isAppUrl(raw: string, devOrigin?: string): boolean {
  try {
    const url = new URL(raw)
    if (url.protocol === `${APP_SCHEME}:` && url.hostname === APP_HOST) return true
    return devOrigin !== undefined && url.origin === new URL(devOrigin).origin
  } catch {
    return false
  }
}

/** Navigations are allowed only inside the app origin. */
export function shouldBlockNavigation(targetUrl: string, devOrigin?: string): boolean {
  return !isAppUrl(targetUrl, devOrigin)
}

type PathModule = Pick<typeof path, 'join' | 'relative' | 'isAbsolute' | 'extname' | 'sep'>

export interface ResolvedAppPath {
  /** Absolute file path inside the renderer root. */
  filePath: string
  /** The request had no file extension, so it is a client-side route and may fall back to index.html. */
  isRoute: boolean
}

/**
 * Maps an `app://lexi/...` URL to a file inside `rootDir`, or `null` when the request must be
 * refused (wrong host, malformed escapes, NUL bytes, backslashes, drive or stream syntax,
 * `..` segments, or anything that would resolve outside the root).
 */
export function resolveAppPath(
  rootDir: string,
  rawUrl: string,
  pathMod: PathModule = path,
): ResolvedAppPath | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== `${APP_SCHEME}:` || url.hostname !== APP_HOST) return null

  let decoded: string
  try {
    decoded = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null

  const segments = decoded.split('/').filter((segment) => segment !== '' && segment !== '.')
  if (segments.some((segment) => segment === '..' || segment.includes(':'))) return null

  const relativePath = segments.length === 0 ? 'index.html' : segments.join('/')
  const filePath = pathMod.join(rootDir, relativePath)
  const rel = pathMod.relative(rootDir, filePath)
  if (rel === '' || rel.startsWith('..') || pathMod.isAbsolute(rel)) return null

  return { filePath, isRoute: pathMod.extname(relativePath) === '' }
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
}

export function mimeTypeFor(filePath: string): string {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'
}

/** Headers added to every `app://` response. */
export function securityHeaders(): Record<string, string> {
  return {
    'Content-Security-Policy': CONTENT_SECURITY_POLICY,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  }
}

/** IPC senders must be our own pages: the app origin or, in development, the Vite dev server. */
export function isTrustedSender(frameUrl: string | undefined, devOrigin?: string): boolean {
  return frameUrl !== undefined && isAppUrl(frameUrl, devOrigin)
}
