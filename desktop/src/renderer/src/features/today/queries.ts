import { useQuery } from '@tanstack/react-query'
import { getApi, unwrap } from '@/lib/api'
import type { ForecastDay, SettingsOut, StatsOverview } from '@/lib/api-types'
import { qk } from '@/lib/query-keys'

/** The shell reads the same key with `select`, so this must return the full response. */
export function useOverviewQuery() {
  return useQuery({
    queryKey: qk.stats.overview(),
    queryFn: async ({ signal }): Promise<StatsOverview> =>
      unwrap(await getApi().GET('/api/stats/overview', { signal })),
  })
}

/** Cards due per study day; day 0 is today (with the overdue ones). */
export function useForecastQuery(days: number) {
  return useQuery({
    queryKey: qk.stats.forecast(days),
    queryFn: async ({ signal }): Promise<ForecastDay[]> =>
      unwrap(await getApi().GET('/api/stats/forecast', { params: { query: { days } }, signal })),
  })
}

/** Shared with the shell and Settings: the full `SettingsOut`. */
export function useSettingsQuery() {
  return useQuery({
    queryKey: qk.settings,
    queryFn: async ({ signal }): Promise<SettingsOut> =>
      unwrap(await getApi().GET('/api/settings', { signal })),
  })
}
