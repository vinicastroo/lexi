import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { protocol } from 'electron'
import { APP_SCHEME, mimeTypeFor, resolveAppPath, securityHeaders } from './security'

/** Must run before `app.whenReady()`. */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
    },
  ])
}

export type ReadFile = (filePath: string) => Promise<Buffer>

/**
 * Pure request handler for `app://lexi/*`: serves files from `rootDir`, falls back to
 * `index.html` for extension-less (client-side route) paths and refuses anything that escapes
 * the root. Kept free of Electron APIs so it can be unit tested.
 */
export function createAppRequestHandler(rootDir: string, read: ReadFile = readFile) {
  const respond = (
    status: number,
    body: string | Uint8Array | null,
    contentType: string,
  ): Response =>
    new Response(body, { status, headers: { ...securityHeaders(), 'Content-Type': contentType } })

  return async (request: Request): Promise<Response> => {
    const resolved = resolveAppPath(rootDir, request.url)
    if (!resolved) return respond(403, 'Forbidden', 'text/plain; charset=utf-8')

    const candidates = [resolved.filePath]
    if (resolved.isRoute) candidates.push(path.join(rootDir, 'index.html'))

    for (const candidate of candidates) {
      try {
        const data = await read(candidate)
        return respond(200, new Uint8Array(data), mimeTypeFor(candidate))
      } catch {
        // try the next candidate
      }
    }
    return respond(404, 'Not found', 'text/plain; charset=utf-8')
  }
}

export function registerAppProtocol(rootDir: string): void {
  protocol.handle(APP_SCHEME, createAppRequestHandler(rootDir))
}
