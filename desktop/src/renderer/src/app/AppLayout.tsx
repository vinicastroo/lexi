import { useQuery } from '@tanstack/react-query'
import { Outlet, useLocation } from 'react-router'
import { z } from 'zod'
import { AppShell } from '@/components/domain'
import { apiGetJson } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { getRuntime } from '@/lib/runtime'
import { navKeyFor } from './nav-key'

const streakSchema = z.object({
  streak: z.object({ current: z.number(), studied_today: z.boolean() }),
})

/** The shell around the main screens: sidebar with streak and version, routed content. */
export function AppLayout() {
  const { pathname } = useLocation()
  const { data: streak } = useQuery({
    queryKey: qk.stats.overview(),
    queryFn: ({ signal }) => apiGetJson('/api/stats/overview', signal),
    select: (raw) => {
      const parsed = streakSchema.safeParse(raw)
      return parsed.success
        ? { days: parsed.data.streak.current, studiedToday: parsed.data.streak.studied_today }
        : null
    },
  })
  return (
    <AppShell active={navKeyFor(pathname)} streak={streak ?? null} version={getRuntime().version}>
      <Outlet />
    </AppShell>
  )
}
