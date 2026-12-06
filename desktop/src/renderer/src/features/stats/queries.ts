import { useQuery } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import type { ActivityDay, ForecastDay, HardCard, StatsOverview } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'
import { ensure } from '../study/ensure'

export const ACTIVITY_DAYS = 84
export const FORECAST_DAYS = 14
export const HARDEST_LIMIT = 5

/**
 * The full `StatsOverview` JSON. The app shell reads the same key through `select`, so this
 * must never trim or reshape the response.
 */
export async function fetchOverview(signal?: AbortSignal): Promise<StatsOverview> {
  return ensure(unwrap(await getApi().GET('/api/stats/overview', { signal })))
}

export function useOverviewQuery() {
  return useQuery({ queryKey: qk.stats.overview(), queryFn: ({ signal }) => fetchOverview(signal) })
}

export function useActivityQuery(days = ACTIVITY_DAYS) {
  return useQuery({
    queryKey: qk.stats.activity(days),
    queryFn: async ({ signal }): Promise<ActivityDay[]> =>
      ensure(
        unwrap(await getApi().GET('/api/stats/activity', { params: { query: { days } }, signal })),
      ),
  })
}

export function useForecastQuery(days = FORECAST_DAYS) {
  return useQuery({
    queryKey: qk.stats.forecast(days),
    queryFn: async ({ signal }): Promise<ForecastDay[]> =>
      ensure(
        unwrap(await getApi().GET('/api/stats/forecast', { params: { query: { days } }, signal })),
      ),
  })
}

export function useHardestQuery(limit = HARDEST_LIMIT) {
  return useQuery({
    queryKey: qk.stats.hardest(limit),
    queryFn: async ({ signal }): Promise<HardCard[]> =>
      ensure(
        unwrap(await getApi().GET('/api/stats/hardest', { params: { query: { limit } }, signal })),
      ),
  })
}
