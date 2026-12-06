import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import type { DeckOut, LibraryDeckOut } from '@/lib/api-types'
import type { Lang } from '@/lib/format'
import { qk } from '@/lib/query-keys'
import { invalidateAfterDeckChange } from '../decks/queries'

/** The 24 library decks, named in the UI language. */
export function useLibraryQuery(lang: Lang, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: qk.library(lang),
    enabled,
    queryFn: async ({ signal }): Promise<LibraryDeckOut[]> =>
      unwrap(await getApi().GET('/api/library', { params: { query: { lang } }, signal })),
  })
}

export function useInstallDeck(lang: Lang) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (key: string): Promise<DeckOut> =>
      unwrap(
        await getApi().POST('/api/library/{key}/install', {
          params: { path: { key }, query: { lang } },
        }),
      ),
    onSuccess: () => invalidateAfterDeckChange(client),
  })
}
