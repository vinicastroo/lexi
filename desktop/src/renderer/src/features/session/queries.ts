import { useQuery } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { ensure } from '../study/ensure'

/** The numbers of one session: every review since `since` (an ISO time with `Z`), optionally for one deck. */
export function useSessionSummaryQuery(since: string, deckId?: number) {
  return useQuery({
    queryKey: qk.stats.session(since, deckId),
    queryFn: async ({ signal }) =>
      ensure(
        unwrap(
          await getApi().GET('/api/stats/session', {
            params: { query: { since, deck_id: deckId } },
            signal,
          }),
        ),
      ),
  })
}
