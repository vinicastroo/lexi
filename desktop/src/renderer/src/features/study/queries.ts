import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { getApi, unwrap } from '@/lib/api'
import type { ReviewIn, StudyNext } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'
import { ensure } from './ensure'

export async function fetchStudyNext(deckId?: number, signal?: AbortSignal): Promise<StudyNext> {
  return ensure(
    unwrap(
      await getApi().GET('/api/study/next', {
        params: { query: { deck_id: deckId } },
        signal,
      }),
    ),
  )
}

/**
 * The card on screen is held by the study state machine; this loads the next one on
 * demand (always fresh) and keeps the cache under `qk.study.next` in step, so Session
 * complete can read `next_due_at` from it.
 */
export function useStudyLoader(deckId?: number) {
  const client = useQueryClient()
  return useCallback(
    () =>
      client.fetchQuery({
        queryKey: qk.study.next(deckId),
        queryFn: ({ signal }) => fetchStudyNext(deckId, signal),
        staleTime: 0,
      }),
    [client, deckId],
  )
}

/** `next_due_at` and what is still due, for Session complete. Shows the cached answer while it refreshes. */
export function useStudyNextQuery(deckId?: number) {
  return useQuery({
    queryKey: qk.study.next(deckId),
    queryFn: ({ signal }) => fetchStudyNext(deckId, signal),
    staleTime: 0,
  })
}

/** PLAN §7.3: review and undo refresh the deck counts and the stats (the study queue is fetched by hand). */
function useRefreshAfterAnswer() {
  const client = useQueryClient()
  return useCallback(() => {
    void client.invalidateQueries({ queryKey: qk.decks.all })
    void client.invalidateQueries({ queryKey: qk.stats.all })
  }, [client])
}

export function useReviewMutation() {
  const refresh = useRefreshAfterAnswer()
  return useMutation({
    mutationFn: async (body: ReviewIn) =>
      ensure(unwrap(await getApi().POST('/api/study/review', { body }))),
    onSuccess: refresh,
  })
}

export function useUndoMutation() {
  const refresh = useRefreshAfterAnswer()
  return useMutation({
    mutationFn: async () => ensure(unwrap(await getApi().POST('/api/study/undo'))),
    onSuccess: refresh,
  })
}
