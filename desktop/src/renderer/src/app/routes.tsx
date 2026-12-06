import type { RouteObject } from 'react-router'
import { DeckPage } from '@/features/deck'
import { DecksPage } from '@/features/decks'
import { LibraryPage } from '@/features/library'
import { SessionPage } from '@/features/session'
import { SettingsPage } from '@/features/settings'
import { StatsPage } from '@/features/stats'
import { StudyPage } from '@/features/study'
import { TodayPage } from '@/features/today'
import { AppLayout } from './AppLayout'
import { GatedLayout } from './GatedLayout'
import { NotFoundPage, RouteError } from './NotFoundPage'

/** The state gallery exists in dev builds and when VITE_ENABLE_BOARDS=1; never in the packaged app. */
export const boardsEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_BOARDS === '1'

const boardRoutes: RouteObject[] = boardsEnabled
  ? [
      {
        path: '__boards',
        HydrateFallback: () => null,
        lazy: async () => ({
          Component: (await import('../boards/BoardsIndexPage')).BoardsIndexPage,
        }),
      },
      {
        path: '__boards/:boardId',
        HydrateFallback: () => null,
        lazy: async () => ({ Component: (await import('../boards/BoardPage')).BoardPage }),
      },
    ]
  : []

/** Everything that needs the engine sits behind the gate (0 · App states). Boards and 404 don't. */
export const appRoutes: RouteObject[] = [
  {
    element: <GatedLayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: '/',
        element: <AppLayout />,
        children: [
          { index: true, element: <TodayPage /> },
          { path: 'decks', element: <DecksPage /> },
          { path: 'decks/:deckId', element: <DeckPage /> },
          { path: 'library', element: <LibraryPage /> },
          { path: 'stats', element: <StatsPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
      { path: '/study', element: <StudyPage /> },
      { path: '/study/done', element: <SessionPage /> },
    ],
  },
  ...boardRoutes,
  { path: '*', element: <NotFoundPage /> },
]
