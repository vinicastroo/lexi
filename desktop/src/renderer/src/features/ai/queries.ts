import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateCollection } from '@/features/card-editor/queries'
import { getApi, unwrap } from '@/lib/api'
import type { CardDraft, GenerateIn } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'

export function useDecksQuery() {
  return useQuery({
    queryKey: qk.decks.list(),
    queryFn: async ({ signal }) => unwrap(await getApi().GET('/api/decks', { signal })),
  })
}

/** Generation takes a while: the caller passes an AbortSignal so Cancel really stops it. */
export function useGenerateCards() {
  return useMutation({
    mutationFn: async ({ input, signal }: { input: GenerateIn; signal: AbortSignal }) =>
      unwrap(await getApi().POST('/api/ai/generate', { body: input, signal })),
  })
}

export function useAddCards() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ deckId, cards }: { deckId: number; cards: CardDraft[] }) =>
      unwrap(await getApi().POST('/api/cards/bulk', { body: { deck_id: deckId, cards } })),
    onSuccess: () => void invalidateCollection(client),
  })
}
