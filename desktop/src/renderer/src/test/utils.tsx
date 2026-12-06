import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router'

/** A client that never retries or caches between tests. */
export function createTestQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } } })
}

/** A path, or a location with router state (e.g. Session complete's `{ since }`). */
type RouteEntry = NonNullable<ComponentProps<typeof MemoryRouter>['initialEntries']>[number]

/** Renders with a memory router and a fresh QueryClient (i18n is initialised in test/setup.ts). */
export function renderWithProviders(
  ui: ReactElement,
  {
    route = '/',
    client = createTestQueryClient(),
    ...options
  }: RenderOptions & { route?: RouteEntry; client?: QueryClient } = {},
) {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </QueryClientProvider>
  )
  return { client, ...render(ui, { wrapper: Wrapper, ...options }) }
}
