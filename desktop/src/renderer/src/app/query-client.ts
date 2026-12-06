import { QueryClient } from '@tanstack/react-query'

/** Defaults from docs/PLAN.md §7.3: fresh for 30 s, one retry, no refetch on window focus. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  })
}
