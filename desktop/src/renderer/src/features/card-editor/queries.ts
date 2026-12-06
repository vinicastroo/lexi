import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import type { CardOut } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'
import { toCreate, toUpdate, type CardFormValues } from './schema'

/** PLAN §7.3: any deck or card change refreshes the decks, the study queue and the stats. */
export function invalidateCollection(client: QueryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: qk.decks.all }),
    client.invalidateQueries({ queryKey: qk.study.all }),
    client.invalidateQueries({ queryKey: qk.stats.all }),
  ]).then(() => undefined)
}

/** One card, always fresh when the editor opens. */
export function useCardQuery(cardId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: qk.cards.detail(cardId ?? 0),
    queryFn: async ({ signal }) =>
      unwrap(
        await getApi().GET('/api/cards/{card_id}', {
          params: { path: { card_id: cardId ?? 0 } },
          signal,
        }),
      ),
    enabled: enabled && cardId !== undefined,
    staleTime: 0,
  })
}

/** Does the deck already hold this front? Debounce the text before passing it in. */
export function useDuplicateQuery(deckId: number, front: string, enabled: boolean) {
  const text = front.trim()
  return useQuery({
    queryKey: qk.decks.cards(deckId, { duplicateOf: text }),
    queryFn: async ({ signal }) =>
      unwrap(
        await getApi().GET('/api/cards/duplicate', {
          params: { query: { deck_id: deckId, front: text } },
          signal,
        }),
      ),
    enabled: enabled && text.length > 0,
    staleTime: 0,
  })
}

/** Dictionary lookup, run on demand (the button), cached for a few minutes per word. */
export function useLookup() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (word: string) =>
      client.fetchQuery({
        queryKey: qk.lookup(word),
        queryFn: async ({ signal }) =>
          unwrap(await getApi().GET('/api/lookup', { params: { query: { word } }, signal })),
        staleTime: 5 * 60_000,
      }),
  })
}

export function useSaveCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input: { deckId: number; cardId?: number; values: CardFormValues }) => {
      const { deckId, cardId, values } = input
      if (cardId === undefined) {
        return unwrap(await getApi().POST('/api/cards', { body: toCreate(deckId, values) }))
      }
      return unwrap(
        await getApi().PATCH('/api/cards/{card_id}', {
          params: { path: { card_id: cardId } },
          body: toUpdate(values),
        }),
      )
    },
    onSuccess: (card: CardOut) => {
      client.setQueryData(qk.cards.detail(card.id), card)
      void invalidateCollection(client)
    },
  })
}

export function useResetCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (cardId: number) =>
      unwrap(
        await getApi().POST('/api/cards/{card_id}/reset', {
          params: { path: { card_id: cardId } },
        }),
      ),
    onSuccess: (card: CardOut) => {
      client.setQueryData(qk.cards.detail(card.id), card)
      void invalidateCollection(client)
    },
  })
}

export function useDeleteCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (cardId: number) =>
      unwrap(
        await getApi().DELETE('/api/cards/{card_id}', { params: { path: { card_id: cardId } } }),
      ),
    onSuccess: () => void invalidateCollection(client),
  })
}

/** Undo of a delete (soft delete, so the card and its progress come back). */
export function useRestoreCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (cardId: number) =>
      unwrap(
        await getApi().POST('/api/cards/{card_id}/restore', {
          params: { path: { card_id: cardId } },
        }),
      ),
    onSuccess: () => void invalidateCollection(client),
  })
}
