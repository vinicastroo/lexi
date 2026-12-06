import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: { handle: vi.fn(), registerSchemesAsPrivileged: vi.fn() } }))

const { createAppRequestHandler } = await import('./protocol')

const root = path.resolve('/srv/renderer')
const files: Record<string, string> = {
  [path.join(root, 'index.html')]: '<html>app</html>',
  [path.join(root, 'assets', 'app.js')]: 'console.log(1)',
}
const read = vi.fn(async (file: string) => {
  const content = files[file]
  if (content === undefined) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
  return Buffer.from(content)
})
const handler = createAppRequestHandler(root, read)
const get = (url: string) => handler(new Request(url))

describe('app:// request handler', () => {
  it('serves files with their type and the security headers', async () => {
    const res = await get('app://lexi/assets/app.js')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('console.log(1)')
    expect(res.headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('serves index.html at the root', async () => {
    const res = await get('app://lexi/')
    expect(await res.text()).toBe('<html>app</html>')
    expect(res.headers.get('content-type')).toContain('text/html')
  })

  it('falls back to index.html for unknown routes', async () => {
    const res = await get('app://lexi/decks/12')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('<html>app</html>')
  })

  it('answers 404 for a missing asset instead of masking it with HTML', async () => {
    const res = await get('app://lexi/assets/missing.js')
    expect(res.status).toBe(404)
    expect(res.headers.get('content-security-policy')).not.toBeNull()
  })

  it('answers 403 and never reads the disk for traversal attempts', async () => {
    read.mockClear()
    for (const url of [
      'app://lexi/%2e%2e%2f%2e%2e%2fetc/passwd',
      'app://lexi/..%5C..%5Cwin.ini',
      'app://other/index.html',
    ]) {
      const res = await get(url)
      expect(res.status).toBe(403)
    }
    expect(read).not.toHaveBeenCalled()
  })

  it('cannot be tricked into leaving the root by plain dot segments', async () => {
    read.mockClear()
    await get('app://lexi/../../etc/passwd')
    for (const [file] of read.mock.calls) expect(file.startsWith(root + path.sep)).toBe(true)
  })
})
