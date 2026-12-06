import { RouterProvider } from 'react-router'
import { AppProviders } from './providers'
import { createAppRouter } from './router'

type Router = ReturnType<typeof createAppRouter>

/** Providers, then the router (whose gated layout shows the 0 · App states until the engine answers). */
export function App({ router }: { router: Router }) {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}
