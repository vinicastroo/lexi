import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initApi } from '@/lib/api'
import { createTestQueryClient } from '@/test/utils'
import { parseAppearance, SYSTEM_APPEARANCE, useAppearance } from './appearance'
import { navKeyFor } from './nav-key'
import { createQueryClient } from './query-client'
import { appRoutes, boardsEnabled } from './routes'

// These tests check routing and layout (shell vs full screen), not the screens
// themselves: each feature has its own tests. Pages are replaced by headings.
vi.mock('@/features/today', () => ({ TodayPage: () => <h1>Today</h1> }))
vi.mock('@/features/decks', () => ({ DecksPage: () => <h1>Decks</h1>, NewDeckDialog: () => null }))
vi.mock('@/features/deck', () => ({ DeckPage: () => <h1>Deck</h1> }))
vi.mock('@/features/library', () => ({ LibraryPage: () => <h1>Library</h1> }))
vi.mock('@/features/stats', () => ({ StatsPage: () => <h1>Stats</h1> }))
vi.mock('@/features/settings', () => ({ SettingsPage: () => <h1>Settings</h1> }))
vi.mock('@/features/study', () => ({ StudyPage: () => <h1>Study</h1> }))
vi.mock('@/features/session', () => ({ SessionPage: () => <h1>Session complete</h1> }))

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function stubApi(
  settings: unknown,
  overview: unknown = { streak: { current: 4, best: 9, studied_today: true } },
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url.endsWith('/api/health')) return json({ status: 'ok', version: '0.1.0' })
      if (url.endsWith('/api/settings'))
        return settings instanceof Response ? settings : json(settings)
      if (url.endsWith('/api/stats/overview')) return json(overview)
      return json({ detail: { code: 'not_found', message: 'nope' } }, 404)
    }),
  )
}

beforeEach(() => {
  initApi({ apiBaseUrl: 'http://engine.test', apiToken: '' })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('query client defaults', () => {
  it('follows the plan: 30 s stale, one retry, no refetch on focus', () => {
    const defaults = createQueryClient().getDefaultOptions().queries
    expect(defaults).toMatchObject({ staleTime: 30_000, retry: 1, refetchOnWindowFocus: false })
  })
})

describe('appearance', () => {
  it('parses theme and language and falls back to system for anything else', () => {
    expect(parseAppearance({ theme: 'dark', language: 'pt-BR', daily_goal: 30 })).toEqual({
      theme: 'dark',
      language: 'pt-BR',
    })
    expect(parseAppearance({ theme: 'neon', language: 'fr' })).toEqual(SYSTEM_APPEARANCE)
    expect(parseAppearance(null)).toEqual(SYSTEM_APPEARANCE)
    expect(parseAppearance({ theme: 'light' })).toEqual({ theme: 'light', language: 'system' })
  })

  function Probe() {
    useAppearance()
    return null
  }

  const mount = () =>
    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <Probe />
      </QueryClientProvider>,
    )

  it('applies the saved theme and language', async () => {
    stubApi({ theme: 'dark', language: 'pt-BR' })
    mount()
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
    await waitFor(() => expect(document.documentElement.lang).toBe('pt-BR'))
  })

  it('falls back to the system theme and the browser language when settings fail', async () => {
    document.documentElement.dataset.theme = 'dark'
    stubApi(json({ detail: { code: 'unauthorized', message: 'x' } }, 401))
    mount()
    await waitFor(() => expect(document.documentElement).not.toHaveAttribute('data-theme'))
    expect(document.documentElement.lang).toBe(navigator.language.startsWith('pt') ? 'pt-BR' : 'en')
  })

  it('"system" language follows the browser', async () => {
    stubApi({ theme: 'light', language: 'system' })
    mount()
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
    expect(document.documentElement.lang).toBe(navigator.language.startsWith('pt') ? 'pt-BR' : 'en')
  })
})

describe('navKeyFor', () => {
  it('maps paths to the nav item', () => {
    expect(navKeyFor('/')).toBe('today')
    expect(navKeyFor('/decks')).toBe('decks')
    expect(navKeyFor('/decks/12')).toBe('decks')
    expect(navKeyFor('/library')).toBe('library')
    expect(navKeyFor('/stats')).toBe('stats')
    expect(navKeyFor('/settings')).toBe('settings')
    expect(navKeyFor('/study')).toBeUndefined()
  })
})

describe('routes', () => {
  function renderAt(path: string) {
    const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    return router
  }

  it.each([
    ['/', 'Today'],
    ['/decks', 'Decks'],
    ['/decks/3', 'Deck'],
    ['/library', 'Library'],
    ['/stats', 'Stats'],
    ['/settings', 'Settings'],
  ])('%s renders inside the shell', async (path, name) => {
    stubApi({ theme: 'system', language: 'en' })
    renderAt(path)
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('shows the active streak from stats in the sidebar', async () => {
    stubApi({ theme: 'system', language: 'en' })
    renderAt('/')
    expect(await screen.findByText('4 day streak')).toBeInTheDocument()
  })

  it('study screens are full screen (no sidebar)', async () => {
    stubApi({ theme: 'system', language: 'en' })
    renderAt('/study')
    expect(await screen.findByRole('heading', { name: 'Study' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })

  it('study/done renders the session screen', async () => {
    stubApi({ theme: 'system', language: 'en' })
    renderAt('/study/done')
    expect(await screen.findByRole('heading', { name: 'Session complete' })).toBeInTheDocument()
  })

  it('unknown paths show the not found page', async () => {
    stubApi({})
    renderAt('/nowhere')
    expect(
      await screen.findByRole('heading', { name: "This page doesn't exist" }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Today' })).toHaveAttribute('href', '/')
  })

  it('the state gallery is available in dev and tests', async () => {
    expect(boardsEnabled).toBe(true)
    stubApi({})
    renderAt('/__boards')
    expect(await screen.findByRole('heading', { name: 'State gallery' })).toBeInTheDocument()
  })

  it('shows the engine gate before the app and not before boards', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    renderAt('/')
    expect(screen.getByRole('status')).toHaveTextContent('Starting Lexi…')
    expect(screen.queryByRole('heading', { name: 'Today' })).not.toBeInTheDocument()
  })
})
