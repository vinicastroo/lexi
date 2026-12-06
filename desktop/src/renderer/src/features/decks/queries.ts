import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { ApiError, getApi, unwrap } from '@/lib/api'
import type {
  CardOut,
  DeckCreate,
  DeckOut,
  DeckUpdate,
  ImportResult,
  CardPage,
} from '@/lib/api-types'
import { qk } from '@/lib/query-keys'

export type CardSort = 'next_review' | 'newest' | 'alphabetical'

/** Cards come 100 at a time (PLAN §7.9: "Load more"). */
export const CARDS_PAGE_SIZE = 100

/** PLAN §7.3: any deck, card, library or import change refreshes decks, study and stats. */
export function invalidateStudyData(client: QueryClient): Promise<unknown> {
  return Promise.all([
    client.invalidateQueries({ queryKey: qk.decks.all }),
    client.invalidateQueries({ queryKey: qk.study.all }),
    client.invalidateQueries({ queryKey: qk.stats.all }),
  ])
}

/** Same, plus the Library's "added" flags (both languages are cached separately). */
export function invalidateAfterDeckChange(client: QueryClient): Promise<unknown> {
  return Promise.all([
    invalidateStudyData(client),
    client.invalidateQueries({ queryKey: qk.library('en') }),
    client.invalidateQueries({ queryKey: qk.library('pt-BR') }),
  ])
}

/** A missing deck won't appear on retry. */
function retryUnlessNotFound(count: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status === 404) return false
  return count < 1
}

export function useDecksQuery() {
  return useQuery({
    queryKey: qk.decks.list(),
    queryFn: async ({ signal }) => unwrap(await getApi().GET('/api/decks', { signal })),
  })
}

export function useDeckQuery(deckId: number) {
  return useQuery({
    queryKey: qk.decks.detail(deckId),
    enabled: Number.isInteger(deckId) && deckId > 0,
    retry: retryUnlessNotFound,
    queryFn: async ({ signal }) =>
      unwrap(
        await getApi().GET('/api/decks/{deck_id}', {
          params: { path: { deck_id: deckId } },
          signal,
        }),
      ),
  })
}

export interface DeckCardsParams {
  q: string
  sort: CardSort
}

/** The cards of a deck, 100 per page; `fetchNextPage` is the "Load more" button. */
export function useDeckCardsQuery(deckId: number, { q, sort }: DeckCardsParams) {
  return useInfiniteQuery({
    queryKey: qk.decks.cards(deckId, { q, sort, limit: CARDS_PAGE_SIZE }),
    enabled: Number.isInteger(deckId) && deckId > 0,
    initialPageParam: 0,
    retry: retryUnlessNotFound,
    // typing in the search keeps the rows on screen until the new ones arrive
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam, signal }): Promise<CardPage> =>
      unwrap(
        await getApi().GET('/api/decks/{deck_id}/cards', {
          params: {
            path: { deck_id: deckId },
            query: { q: q || undefined, sort, offset: pageParam, limit: CARDS_PAGE_SIZE },
          },
          signal,
        }),
      ),
    getNextPageParam: (last) => {
      const next = last.offset + last.items.length
      return next < last.total ? next : undefined
    },
  })
}

export function useCreateDeck() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: DeckCreate): Promise<DeckOut> =>
      unwrap(await getApi().POST('/api/decks', { body })),
    onSuccess: () => invalidateStudyData(client),
  })
}

export function useUpdateDeck(deckId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: DeckUpdate): Promise<DeckOut> =>
      unwrap(
        await getApi().PATCH('/api/decks/{deck_id}', {
          params: { path: { deck_id: deckId } },
          body,
        }),
      ),
    onSuccess: () => invalidateStudyData(client),
  })
}

export function useDeleteDeck() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (deckId: number): Promise<void> => {
      unwrap(
        await getApi().DELETE('/api/decks/{deck_id}', {
          params: { path: { deck_id: deckId } },
        }),
      )
    },
    onSuccess: async (_data, deckId) => {
      // The deck is gone: drop its queries so nothing refetches a 404 while we navigate away.
      client.removeQueries({ queryKey: qk.decks.detail(deckId) })
      client.removeQueries({ queryKey: ['decks', 'cards', deckId] })
      await invalidateAfterDeckChange(client)
    },
  })
}

export function useImportCards(deckId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (file: File): Promise<ImportResult> =>
      unwrap(
        await getApi().POST('/api/decks/{deck_id}/import', {
          params: { path: { deck_id: deckId } },
          body: { file: file as unknown as string },
          // openapi-fetch drops the JSON content type for FormData, so the boundary is set by fetch.
          bodySerializer: () => {
            const form = new FormData()
            form.append('file', file)
            return form
          },
        }),
      ),
    onSuccess: () => invalidateStudyData(client),
  })
}

export function useDeleteCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (cardId: number): Promise<number> => {
      unwrap(
        await getApi().DELETE('/api/cards/{card_id}', { params: { path: { card_id: cardId } } }),
      )
      return cardId
    },
    onSuccess: () => invalidateStudyData(client),
  })
}

export function useRestoreCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (cardId: number): Promise<CardOut> =>
      unwrap(
        await getApi().POST('/api/cards/{card_id}/restore', {
          params: { path: { card_id: cardId } },
        }),
      ),
    onSuccess: () => invalidateStudyData(client),
  })
}

export interface ExportedFile {
  blob: Blob
  filename: string
}

/** `attachment; filename="deck.csv"` or `filename*=UTF-8''deck%20x.csv` -> the file name. */
export function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header)
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''))
    } catch {
      // fall through to the plain form
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header)
  return plain?.[1]?.trim() || fallback
}

/** The CSV needs the auth header, so it is fetched as a blob and saved from an object URL. */
export async function fetchDeckExport(deckId: number, fallbackName: string): Promise<ExportedFile> {
  const result = await getApi().GET('/api/decks/{deck_id}/export', {
    params: { path: { deck_id: deckId } },
    parseAs: 'blob',
  })
  const blob = unwrap(result) as unknown as Blob // parseAs: 'blob'; the schema types the JSON body
  return {
    blob,
    filename: filenameFromDisposition(
      result.response.headers.get('Content-Disposition'),
      fallbackName,
    ),
  }
}

export function useExportDeck() {
  return useMutation({
    mutationFn: ({ deckId, fallbackName }: { deckId: number; fallbackName: string }) =>
      fetchDeckExport(deckId, fallbackName),
  })
}
