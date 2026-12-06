import { vi } from 'vitest'
import { initApi } from '@/lib/api'

/** What a route handler gets. */
export interface RecordedCall {
  method: string
  path: string
  query: URLSearchParams
  /** Parsed JSON body, a `FormData` for uploads, or undefined. */
  body: unknown
  signal: AbortSignal
}

export type Reply = Response | { status?: number; body?: unknown } | object | null | undefined
export type Handler = Reply | ((call: RecordedCall) => Reply | Promise<Reply>)

/** A JSON reply with a status (errors use the engine's `{detail: {code, message}}` shape). */
export const reply = (body: unknown, status = 200) => ({ status, body })
export const fail = (status: number, code: string, message = code) =>
  reply({ detail: { code, message } }, status)

function toResponse(value: Reply): Response {
  if (value instanceof Response) return value
  if (value === undefined || value === null) return new Response(null, { status: 204 })
  const wrapped = value as { status?: number; body?: unknown }
  const isWrapper = 'status' in wrapped || 'body' in wrapped
  const status = isWrapper ? (wrapped.status ?? 200) : 200
  const body = isWrapper ? wrapped.body : value
  if (status === 204 || body === undefined) return new Response(null, { status })
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/**
 * Stubs `fetch` for the typed API client. Routes are keyed `"GET /api/settings"`; a value is a
 * fixed reply or a function of the call. Unknown routes answer 404 so nothing is silent.
 */
export function mockApi(routes: Record<string, Handler>) {
  initApi({ apiBaseUrl: 'http://engine.test', apiToken: '' })
  const calls: RecordedCall[] = []
  const stub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init)
    const url = new URL(request.url)
    const raw = await request.clone().arrayBuffer()
    let body: unknown
    if ((request.headers.get('content-type') ?? '').startsWith('multipart/')) {
      body = await request.clone().formData()
    } else if (raw.byteLength > 0) {
      body = JSON.parse(new TextDecoder().decode(raw))
    }
    const call: RecordedCall = {
      method: request.method,
      path: url.pathname,
      query: url.searchParams,
      body,
      signal: request.signal,
    }
    calls.push(call)
    const handler = routes[`${request.method} ${url.pathname}`]
    if (handler === undefined) return toResponse(fail(404, 'not_found'))
    return toResponse(typeof handler === 'function' ? await handler(call) : handler)
  })
  vi.stubGlobal('fetch', stub)
  return {
    calls,
    /** Calls made to one route. */
    to: (key: string) => calls.filter((call) => `${call.method} ${call.path}` === key),
  }
}
