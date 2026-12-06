import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiGetJson, checkHealth, getApi, initApi, unwrap } from './api'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  initApi({ apiBaseUrl: 'http://engine.test/', apiToken: 'tok' })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ApiError.fromBody', () => {
  it('reads our {detail: {code, message, ...extra}} shape', () => {
    const error = ApiError.fromBody(409, {
      detail: { code: 'already_installed', message: 'Already there.', deck_id: 7 },
    })
    expect(error).toBeInstanceOf(Error)
    expect(error.status).toBe(409)
    expect(error.code).toBe('already_installed')
    expect(error.message).toBe('Already there.')
    expect(error.extra).toEqual({ deck_id: 7 })
  })

  it('turns FastAPI 422 lists into a validation error', () => {
    const error = ApiError.fromBody(422, {
      detail: [
        { loc: ['body', 'front'], msg: 'Field required', type: 'missing' },
        { loc: ['body', 'count'], msg: 'Input should be greater than 4', type: 'greater_than' },
        { msg: 'Plain' },
      ],
    })
    expect(error.code).toBe('validation')
    expect(error.status).toBe(422)
    expect(error.message).toBe(
      'front: Field required; count: Input should be greater than 4; Plain',
    )
    expect(error.extra.errors).toHaveLength(3)
  })

  it('handles string details, odd bodies and a missing code', () => {
    expect(ApiError.fromBody(500, { detail: 'boom' })).toMatchObject({
      code: 'unknown',
      message: 'boom',
    })
    expect(ApiError.fromBody(500, undefined)).toMatchObject({
      code: 'unknown',
      message: 'Request failed (500)',
    })
    expect(ApiError.fromBody(400, { detail: { message: 'x' } }).code).toBe('unknown')
    expect(ApiError.fromBody(400, { detail: { code: 'x' } }).message).toBe('Request failed (400)')
    expect(ApiError.fromBody(422, { detail: [] }).message).toBe('Invalid request')
  })
})

describe('unwrap', () => {
  const response = (status: number) => ({ status }) as Response

  it('returns the data', () => {
    expect(unwrap({ data: { id: 1 }, response: response(200) })).toEqual({ id: 1 })
  })

  it('returns undefined for 204', () => {
    expect(unwrap({ data: undefined as never, response: response(204) })).toBeUndefined()
  })

  it('throws an ApiError built from the error body', () => {
    const result = {
      error: { detail: { code: 'not_found', message: 'Nope' } },
      response: response(404),
    }
    expect(() => unwrap<unknown>(result)).toThrowError(ApiError)
    try {
      unwrap<unknown>(result)
    } catch (error) {
      expect(error).toMatchObject({ status: 404, code: 'not_found', message: 'Nope' })
    }
  })
})

describe('client', () => {
  it('sends the bearer token and targets the base URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    // The generated paths don't exist yet: call through the untyped surface.
    const client = getApi() as unknown as {
      GET: (path: string) => Promise<{ data?: unknown; response: Response }>
    }
    const { data } = await client.GET('/api/ping')
    expect(data).toEqual({ ok: true })
    const request = fetchMock.mock.calls[0]![0] as Request
    expect(request.url).toBe('http://engine.test/api/ping')
    expect(request.headers.get('Authorization')).toBe('Bearer tok')
  })

  it('sends no Authorization header without a token', async () => {
    initApi({ apiBaseUrl: 'http://engine.test', apiToken: '' })
    const fetchMock = vi.fn().mockResolvedValue(json({}))
    vi.stubGlobal('fetch', fetchMock)
    const client = getApi() as unknown as { GET: (path: string) => Promise<unknown> }
    await client.GET('/api/ping')
    expect((fetchMock.mock.calls[0]![0] as Request).headers.has('Authorization')).toBe(false)
  })

  it('surfaces error bodies through unwrap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ detail: { code: 'busy', message: 'Busy' } }, 503)),
    )
    const client = getApi() as unknown as {
      GET: (path: string) => Promise<{ data?: unknown; error?: unknown; response: Response }>
    }
    const result = await client.GET('/api/x')
    expect(() => unwrap(result as { error: unknown; response: Response })).toThrowError(/Busy/)
  })
})

describe('apiGetJson and checkHealth', () => {
  it('fetches JSON with the token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ theme: 'dark' }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(apiGetJson('/api/settings')).resolves.toEqual({ theme: 'dark' })
    expect(fetchMock).toHaveBeenCalledWith('http://engine.test/api/settings', {
      signal: undefined,
      headers: { Authorization: 'Bearer tok' },
    })
  })

  it('throws ApiError on failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ detail: { code: 'unauthorized', message: 'No' } }, 401)),
    )
    await expect(apiGetJson('/api/settings')).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
    })
  })

  it('survives non-JSON error bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('oops', { status: 500 })))
    await expect(apiGetJson('/api/settings')).rejects.toMatchObject({
      code: 'unknown',
      status: 500,
    })
  })

  it('checkHealth is true on 200 and false on errors or network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ status: 'ok' })))
    await expect(checkHealth()).resolves.toBe(true)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({}, 500)))
    await expect(checkHealth()).resolves.toBe(false)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(checkHealth()).resolves.toBe(false)
  })
})
