import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './api-schema'
import type { RuntimeConfig } from './runtime'

type ErrorBody = { detail?: unknown }

/** An error answered by the engine (`{detail: {code, message}}`) or by FastAPI validation (422). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly extra: Record<string, unknown>

  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.extra = extra
  }

  /** Builds the error from whatever the server sent as the body. */
  static fromBody(status: number, body: unknown): ApiError {
    const detail = (body as ErrorBody | null | undefined)?.detail
    if (Array.isArray(detail)) {
      const message = detail
        .map((item) => {
          const entry = item as { loc?: unknown[]; msg?: string }
          const field = (entry.loc ?? []).filter((part) => part !== 'body').join('.')
          return field ? `${field}: ${entry.msg ?? ''}` : (entry.msg ?? '')
        })
        .filter(Boolean)
        .join('; ')
      return new ApiError(status, 'validation', message || 'Invalid request', { errors: detail })
    }
    if (detail && typeof detail === 'object') {
      const { code, message, ...extra } = detail as Record<string, unknown>
      return new ApiError(
        status,
        typeof code === 'string' ? code : 'unknown',
        typeof message === 'string' ? message : `Request failed (${status})`,
        extra,
      )
    }
    if (typeof detail === 'string') return new ApiError(status, 'unknown', detail)
    return new ApiError(status, 'unknown', `Request failed (${status})`)
  }
}

let baseUrl = ''
let token = ''

const authMiddleware: Middleware = {
  onRequest({ request }) {
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
}

function makeClient(url: string) {
  const client = createClient<paths>({
    baseUrl: url,
    // Resolved on every call so tests (and polyfills) can swap fetch.
    fetch: (request) => globalThis.fetch(request),
  })
  client.use(authMiddleware)
  return client
}

let client = makeClient(baseUrl)

/** Points the typed client at the engine. Call once at boot (and again in tests). */
export function initApi(config: Pick<RuntimeConfig, 'apiBaseUrl' | 'apiToken'>): void {
  baseUrl = config.apiBaseUrl.replace(/\/+$/, '')
  token = config.apiToken
  client = makeClient(baseUrl)
}

/** The typed openapi-fetch client. Use with `unwrap()`. */
export function getApi() {
  return client
}

/** Any openapi-fetch result: a success branch with `data`, an error branch with `error`. */
type FetchResult = { data?: unknown; error?: unknown; response: Response }

/** The data type of the success branch (the error branch never reaches the caller). */
type SuccessData<R> = R extends { data: infer D; error?: never } ? D : never

/** Returns `data` or throws an `ApiError`. 204 responses give `undefined`. */
export function unwrap<R extends FetchResult>(result: R): SuccessData<R> {
  if (result.error !== undefined) {
    throw ApiError.fromBody(result.response.status, result.error)
  }
  return result.data as SuccessData<R>
}

/**
 * Untyped GET for the few app-level reads that must work before the generated
 * types exist (settings for theme and language). The caller validates the shape.
 */
export async function apiGetJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await globalThis.fetch(`${baseUrl}${path}`, {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) throw ApiError.fromBody(response.status, body)
  return body
}

/** Is the engine answering? Never throws. */
export async function checkHealth(signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await globalThis.fetch(`${baseUrl}/api/health`, { signal })
    return response.ok
  } catch {
    return false
  }
}
