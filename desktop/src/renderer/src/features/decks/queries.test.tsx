import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { qk } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/utils'
import { DECKS_DEFAULT } from './fixtures'
import { mockApi, reply } from './mock-api'
import {
  fetchDeckExport,
  filenameFromDisposition,
  useCreateDeck,
  useDeckCardsQuery,
  useDeleteCard,
  useDeleteDeck,
  useImportCards,
  useRestoreCard,
  useUpdateDeck,
} from './queries'

function setup() {
  const client = createTestQueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const invalidated = () => invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))
  return { client, wrapper, invalidated }
}

const body = { name: 'x', color: 'sky', cover: 'work' } as const

describe('mutation invalidation (PLAN §7.3)', () => {
  const all = [
    JSON.stringify(qk.decks.all),
    JSON.stringify(qk.study.all),
    JSON.stringify(qk.stats.all),
  ]

  it.each([
    [
      'create deck',
      () => useCreateDeck(),
      { 'POST /api/decks': reply(201, DECKS_DEFAULT[0]) },
      body,
    ],
    ['update deck', () => useUpdateDeck(1), { 'PATCH /api/decks/1': DECKS_DEFAULT[0] }, body],
    ['delete card', () => useDeleteCard(), { 'DELETE /api/cards/5': reply(204) }, 5],
    ['restore card', () => useRestoreCard(), { 'POST /api/cards/5/restore': { id: 5 } }, 5],
    [
      'import cards',
      () => useImportCards(1),
      { 'POST /api/decks/1/import': { imported: 1, skipped: 0, errors: [] } },
      new File(['a,b'], 'x.csv'),
    ],
  ] as const)('%s refreshes decks, study and stats', async (_name, hook, routes, arg) => {
    mockApi(routes as never)
    const { wrapper, invalidated } = setup()
    const { result } = renderHook(hook as () => { mutateAsync: (v: unknown) => Promise<unknown> }, {
      wrapper,
    })
    await result.current.mutateAsync(arg)
    for (const key of all) expect(invalidated()).toContain(key)
  })

  it('deleting a deck also refreshes the library flags and drops the deck queries', async () => {
    mockApi({ 'DELETE /api/decks/3': reply(204) })
    const { client, wrapper, invalidated } = setup()
    client.setQueryData(qk.decks.detail(3), { id: 3 })
    const { result } = renderHook(() => useDeleteDeck(), { wrapper })
    await result.current.mutateAsync(3)
    expect(client.getQueryData(qk.decks.detail(3))).toBeUndefined()
    expect(invalidated()).toContain(JSON.stringify(qk.library('pt-BR')))
  })

  it('sends the import as multipart form data', async () => {
    const api = mockApi({ 'POST /api/decks/1/import': { imported: 2, skipped: 0, errors: [] } })
    const { wrapper } = setup()
    const { result } = renderHook(() => useImportCards(1), { wrapper })
    await result.current.mutateAsync(new File(['a,b'], 'x.csv', { type: 'text/csv' }))
    const form = await api.calls[0]!.request.formData()
    expect(await (form.get('file') as Blob).text()).toBe('a,b')
  })
})

describe('useDeckCardsQuery', () => {
  const page = (offset: number, count: number) => ({
    items: Array.from({ length: count }, (_, i) => ({ id: offset + i })),
    total: 150,
    offset,
    limit: 100,
  })

  it('asks for 100 at a time and loads the next page', async () => {
    const api = mockApi({
      'GET /api/decks/1/cards': ({ search }) =>
        search.get('offset') === '0' ? page(0, 100) : page(100, 50),
    })
    const { wrapper } = setup()
    const { result } = renderHook(() => useDeckCardsQuery(1, { q: 'up', sort: 'newest' }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(api.calls[0]?.search.get('limit')).toBe('100')
    expect(api.calls[0]?.search.get('q')).toBe('up')
    expect(api.calls[0]?.search.get('sort')).toBe('newest')
    expect(result.current.hasNextPage).toBe(true)
    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.hasNextPage).toBe(false)
  })
})

describe('export', () => {
  it('reads the file name from Content-Disposition', () => {
    expect(filenameFromDisposition('attachment; filename="deck.csv"', 'x.csv')).toBe('deck.csv')
    expect(filenameFromDisposition("attachment; filename*=UTF-8''Meu%20deck.csv", 'x.csv')).toBe(
      'Meu deck.csv',
    )
    expect(filenameFromDisposition(null, 'x.csv')).toBe('x.csv')
  })

  it('fetches the CSV as a blob', async () => {
    mockApi({
      'GET /api/decks/1/export': reply(200, 'front,back\na,b', {
        'content-disposition': 'attachment; filename="deck-1.csv"',
      }),
    })
    const file = await fetchDeckExport(1, 'fallback.csv')
    expect(file.filename).toBe('deck-1.csv')
    expect(await file.blob.text()).toContain('front,back')
  })
})
