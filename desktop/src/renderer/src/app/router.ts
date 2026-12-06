import { createHashRouter } from 'react-router'
import { appRoutes } from './routes'

/** Hash router: works under the custom `app://` protocol and from file URLs. */
export function createAppRouter() {
  return createHashRouter(appRoutes)
}
