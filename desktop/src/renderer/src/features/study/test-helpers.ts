import { vi } from 'vitest'
import { initApi } from '@/lib/api'

export interface FakeRequest {
  method: string
  path: string
  query: URLSearchParams
  body: unknown
}

export interface FakeReply {
  status?: number
  json?: unknown
}

export type FakeHandler = (request: FakeRequest) => FakeReply | Promise<FakeReply> | undefined

/** Replaces `fetch` with a router over the engine's routes; returns every request it saw. */
export function fakeEngine(handler: FakeHandler) {
  initApi({ apiBaseUrl: 'http://engine.test', apiToken: '' })
  const seen: FakeRequest[] = []
  const fetchMock = vi.fn(async (input: Request) => {
    const url = new URL(input.url)
    const text = await input.clone().text()
    const request: FakeRequest = {
      method: input.method,
      path: url.pathname,
      query: url.searchParams,
      body: text ? JSON.parse(text) : undefined,
    }
    seen.push(request)
    const reply = (await handler(request)) ?? {
      status: 404,
      json: { detail: { code: 'not_found', message: 'No route' } },
    }
    return new Response(reply.status === 204 ? null : JSON.stringify(reply.json ?? {}), {
      status: reply.status ?? 200,
      headers: { 'content-type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { seen, fetchMock }
}

export function apiError(status: number, code: string, message = code): FakeReply {
  return { status, json: { detail: { code, message } } }
}

/** A promise settled by hand, to hold a save "in flight". */
export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
