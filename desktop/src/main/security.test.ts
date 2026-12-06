import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CONTENT_SECURITY_POLICY,
  isAllowedExternalUrl,
  isAppUrl,
  isTrustedSender,
  mimeTypeFor,
  resolveAppPath,
  securityHeaders,
  shouldBlockNavigation,
} from './security'

describe('isAllowedExternalUrl', () => {
  it.each(['https://example.com/a?b=1', 'http://example.com', 'HTTPS://EXAMPLE.COM'])(
    'allows %s',
    (url) => expect(isAllowedExternalUrl(url)).toBe(true),
  )

  it.each([
    'file:///etc/passwd',
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'app://lexi/',
    'ms-msdt:/id PCWDiagnostic',
    'vscode://file/x',
    'not a url',
    '',
    'https://',
  ])('refuses %s', (url) => expect(isAllowedExternalUrl(url)).toBe(false))

  it('refuses non-strings', () => {
    expect(isAllowedExternalUrl(undefined)).toBe(false)
    expect(isAllowedExternalUrl(42)).toBe(false)
    expect(isAllowedExternalUrl({ href: 'https://example.com' })).toBe(false)
  })
})

describe('app origin checks', () => {
  it('recognises the app origin and the dev server only', () => {
    expect(isAppUrl('app://lexi/')).toBe(true)
    expect(isAppUrl('app://lexi/#/decks')).toBe(true)
    expect(isAppUrl('app://other/')).toBe(false)
    expect(isAppUrl('https://lexi/')).toBe(false)
    expect(isAppUrl('http://localhost:5173/', 'http://localhost:5173')).toBe(true)
    expect(isAppUrl('http://localhost:5173/', undefined)).toBe(false)
    expect(isAppUrl('http://localhost:9999/', 'http://localhost:5173')).toBe(false)
    expect(isAppUrl('garbage')).toBe(false)
  })

  it('blocks navigation away from the origin', () => {
    expect(shouldBlockNavigation('app://lexi/#/study')).toBe(false)
    expect(shouldBlockNavigation('https://evil.example/')).toBe(true)
    expect(shouldBlockNavigation('file:///C:/Windows/win.ini')).toBe(true)
  })

  it('trusts only IPC senders on the app origin', () => {
    expect(isTrustedSender('app://lexi/')).toBe(true)
    expect(isTrustedSender('https://evil.example/')).toBe(false)
    expect(isTrustedSender(undefined)).toBe(false)
  })
})

describe('resolveAppPath', () => {
  const root = path.resolve('/srv/out/renderer')

  it('serves index.html for the root', () => {
    expect(resolveAppPath(root, 'app://lexi/')).toEqual({
      filePath: path.join(root, 'index.html'),
      isRoute: false,
    })
    expect(resolveAppPath(root, 'app://lexi')?.filePath).toBe(path.join(root, 'index.html'))
  })

  it('maps asset paths and ignores query and hash', () => {
    expect(resolveAppPath(root, 'app://lexi/assets/index-abc.js?v=1#x')).toEqual({
      filePath: path.join(root, 'assets', 'index-abc.js'),
      isRoute: false,
    })
  })

  it('flags extension-less paths as client-side routes', () => {
    expect(resolveAppPath(root, 'app://lexi/decks/3')?.isRoute).toBe(true)
  })

  it('decodes percent-encoded names', () => {
    expect(resolveAppPath(root, 'app://lexi/assets/caf%C3%A9.svg')?.filePath).toBe(
      path.join(root, 'assets', 'café.svg'),
    )
  })

  it.each([
    'app://lexi/%2E%2E%2Fsecret.txt',
    'app://lexi/assets/%2e%2e%2f%2e%2e%2fsecret',
    'app://lexi/..%5Csecret.txt',
    'app://lexi/assets\\..\\..\\secret.txt',
    'app://lexi/C:/Windows/win.ini',
    'app://lexi/index.html::$DATA',
    'app://lexi/a%00.js',
    'app://lexi/%E0%A4%A',
    'app://other/index.html',
    'https://lexi/index.html',
    'not a url',
  ])('refuses %s', (url) => {
    expect(resolveAppPath(root, url)).toBeNull()
  })

  it('clamps dot segments that the URL parser already resolved to the root', () => {
    for (const url of [
      'app://lexi/../secret.txt',
      'app://lexi/assets/../../secret.txt',
      'app://lexi/%2e%2e/secret.txt',
    ]) {
      expect(resolveAppPath(root, url)?.filePath).toBe(path.join(root, 'secret.txt'))
    }
  })

  it('stays inside the root with Windows path semantics too', () => {
    const winRoot = 'C:\\app\\resources\\app.asar\\out\\renderer'
    const win = path.win32
    expect(resolveAppPath(winRoot, 'app://lexi/assets/a.js', win)?.filePath).toBe(
      'C:\\app\\resources\\app.asar\\out\\renderer\\assets\\a.js',
    )
    expect(resolveAppPath(winRoot, 'app://lexi/..%5C..%5Cwin.ini', win)).toBeNull()
    expect(resolveAppPath(winRoot, 'app://lexi/D:/x', win)).toBeNull()
  })
})

describe('headers and mime types', () => {
  it('sends the CSP from the plan on every response', () => {
    const csp = securityHeaders()['Content-Security-Policy']
    expect(csp).toBe(CONTENT_SECURITY_POLICY)
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "media-src 'self' https: blob: data:",
      "font-src 'self' data:",
      "connect-src 'self' http://127.0.0.1:*",
    ]) {
      expect(csp).toContain(directive)
    }
    expect(csp).not.toContain("'unsafe-eval'")
    expect(securityHeaders()['X-Content-Type-Options']).toBe('nosniff')
  })

  it('knows the renderer file types', () => {
    expect(mimeTypeFor('/x/index.html')).toBe('text/html; charset=utf-8')
    expect(mimeTypeFor('/x/a.JS')).toBe('text/javascript; charset=utf-8')
    expect(mimeTypeFor('/x/a.css')).toBe('text/css; charset=utf-8')
    expect(mimeTypeFor('/x/a.svg')).toBe('image/svg+xml')
    expect(mimeTypeFor('/x/a.woff2')).toBe('font/woff2')
    expect(mimeTypeFor('/x/a.bin')).toBe('application/octet-stream')
  })
})
