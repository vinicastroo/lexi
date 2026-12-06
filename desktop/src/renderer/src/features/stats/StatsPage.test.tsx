import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { qk } from '@/lib/query-keys'
import { apiError, fakeEngine, type FakeHandler } from '../study/test-helpers'
import { ACTIVITY, FORECAST, HARDEST, OVERVIEW, OVERVIEW_EMPTY } from './fixtures'
import { StatsPage } from './StatsPage'

function renderStats(handler?: FakeHandler) {
  const engine = fakeEngine((request) => {
    const custom = handler?.(request)
    if (custom) return custom
    switch (request.path) {
      case '/api/stats/overview':
        return { json: OVERVIEW }
      case '/api/stats/activity':
        return { json: ACTIVITY }
      case '/api/stats/forecast':
        return { json: FORECAST }
      case '/api/stats/hardest':
        return { json: HARDEST }
    }
    return undefined
  })
  const view = renderWithProviders(
    <Routes>
      <Route path="/stats" element={<StatsPage />} />
      <Route path="/study" element={<p>Study screen</p>} />
    </Routes>,
    { route: '/stats' },
  )
  return { ...engine, ...view }
}

describe('StatsPage', () => {
  it('asks for 84 days of activity, 14 of forecast and the top 5 hardest cards', async () => {
    const { seen } = renderStats()
    await screen.findByText('to put up with something you cannot change')
    const query = (path: string) => seen.find((r) => r.path === path)?.query
    expect(query('/api/stats/activity')?.get('days')).toBe('84')
    expect(query('/api/stats/forecast')?.get('days')).toBe('14')
    expect(query('/api/stats/hardest')?.get('limit')).toBe('5')
  })

  it('fills every section from its own endpoint', async () => {
    renderStats()
    expect(await screen.findByText('87%')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Reviews due per day' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Hardest cards' })).toHaveTextContent('rule of thumb')
  })

  it('keeps the full StatsOverview JSON under the key the app shell shares', async () => {
    const { client } = renderStats()
    await screen.findByText('87%')
    // The shell reads the streak from this key with `select`: nothing may be trimmed.
    expect(client.getQueryData(qk.stats.overview())).toEqual(OVERVIEW)
  })

  it('a section that fails shows its error and the rest still render; Try again refetches it', async () => {
    const user = userEvent.setup()
    let fail = true
    renderStats((request) => {
      if (request.path === '/api/stats/forecast' && fail) {
        fail = false
        return apiError(500, 'unknown')
      }
      return undefined
    })
    const section = await screen.findByRole('region', { name: 'Upcoming reviews' })
    expect(await within(section).findByRole('alert')).toHaveTextContent(
      "Couldn't load your upcoming reviews",
    )
    expect(await screen.findByText('87%')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Hardest cards' })).toHaveTextContent('rule of thumb')

    await user.click(within(section).getByRole('button', { name: 'Try again' }))
    expect(
      await within(section).findByRole('img', { name: 'Reviews due per day' }),
    ).toBeInTheDocument()
  })

  it('empty first time: the mascot piece, and Study now goes to Study', async () => {
    const user = userEvent.setup()
    renderStats((request) =>
      request.path === '/api/stats/overview' ? { json: OVERVIEW_EMPTY } : undefined,
    )
    await user.click(await screen.findByRole('button', { name: 'Study now' }))
    expect(await screen.findByText('Study screen')).toBeInTheDocument()
  })
})
