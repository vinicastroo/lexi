import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import { invalidateCollection } from '@/features/card-editor/queries'
import type { SettingsOut, SettingsPatch } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'

export async function fetchSettings(signal?: AbortSignal): Promise<SettingsOut> {
  return unwrap(await getApi().GET('/api/settings', { signal }))
}

/**
 * The full settings. `qk.settings` is shared with the app shell (theme and language read it
 * with `select`), so this query must keep returning the whole `SettingsOut`.
 */
export function useSettingsQuery<T = SettingsOut>(select?: (settings: SettingsOut) => T) {
  return useQuery({
    queryKey: qk.settings,
    queryFn: ({ signal }) => fetchSettings(signal),
    select,
  })
}

export function usePatchSettings() {
  return useMutation({
    mutationFn: async (patch: SettingsPatch) =>
      unwrap(await getApi().PATCH('/api/settings', { body: patch })),
  })
}

/** Tests the saved key with a 1-token call. Always answers 200 with `{ok, code, message}`. */
export function useTestKey() {
  return useMutation({
    mutationFn: async () => unwrap(await getApi().POST('/api/settings/ai/test')),
  })
}

export function useResetProgress() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => unwrap(await getApi().POST('/api/settings/reset-progress')),
    onSuccess: () => void invalidateCollection(client),
  })
}

/** Imports a CSV into a deck (same endpoint as the Deck screen's menu). */
export function useImportCsv() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ deckId, file }: { deckId: number; file: File }) =>
      unwrap(
        await getApi().POST('/api/decks/{deck_id}/import', {
          params: { path: { deck_id: deckId } },
          // The generated type calls the file a string; the wire format is multipart.
          body: { file: file as unknown as string },
          bodySerializer: (body) => {
            const data = new FormData()
            data.append('file', body.file as unknown as Blob, file.name)
            return data
          },
        }),
      ),
    onSuccess: () => void invalidateCollection(client),
  })
}

/** `GET /api/export` as a Blob. It goes through the typed client so the auth header is added. */
export async function fetchBackup(): Promise<Blob> {
  const result = await getApi().GET('/api/export', { parseAs: 'blob' })
  return unwrap(result) as unknown as Blob // parseAs: 'blob'; the schema types the JSON body
}
