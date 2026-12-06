import { vi } from 'vitest'
import { initApi } from '@/lib/api'

export interface MockRequest {
  method: string
  path: string
  search: URLSearchParams
  request: Request
}

export type Handler =
  ((request: MockRequest) => unknown) | Record<string, unknown> | readonly unknown[] | string

/** Marks a reply with a status and body (errors, 204). */
export function reply(status: number, body?: unknown, headers?: Record<string, string>) {
  return { __reply: true as const, status, body, headers }
}

/**
 * Stubs `fetch` for the typed API client. Keys are `"GET /api/decks"`; every call is recorded in `calls`.
 * Unknown routes answer 404 so a test notices what it forgot.
 */
export function mockApi(routes: Record<string, Handler>) {
  initApi({ apiBaseUrl: 'http://api.test', apiToken: '' })
  const calls: MockRequest[] = []
  const fetchMock = vi.fn(async (input: Request) => {
    const url = new URL(input.url)
    const call: MockRequest = {
      method: input.method,
      path: url.pathname,
      search: url.searchParams,
      request: input,
    }
    calls.push(call)
    const handler = routes[`${input.method} ${url.pathname}`]
    if (handler === undefined) {
      return new Response(JSON.stringify({ detail: { code: 'not_found', message: 'no route' } }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      })
    }
    const value: unknown = typeof handler === 'function' ? await handler(call) : handler
    const wrapped = value as {
      __reply?: true
      status: number
      body?: unknown
      headers?: Record<string, string>
    }
    const status = wrapped?.__reply ? wrapped.status : 200
    const body = wrapped?.__reply ? wrapped.body : value
    if (status === 204 || body === undefined) return new Response(null, { status })
    if (typeof body === 'string') {
      return new Response(body, {
        status,
        headers: { 'content-type': 'text/csv', ...wrapped.headers },
      })
    }
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...wrapped?.headers },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    calls,
    fetchMock,
    count: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key).length,
  }
}
