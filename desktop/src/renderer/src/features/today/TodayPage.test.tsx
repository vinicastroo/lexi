import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DECKS_DEFAULT } from '../decks/fixtures'
import { mockApi, reply } from '../decks/mock-api'
import { libraryFixture } from '../library/fixtures'
import { FORECAST_TOMORROW, overviewFixture } from './fixtures'
import { TodayPage } from './TodayPage'

vi.mock('@/features/ai', () => ({ GenerateDialog: () => null }))

const settings = { level: 'basic', new_cards_per_day: 15, daily_goal: 30 }

function Where() {
  return <p data-testid="where">{useLocation().pathname + useLocation().search}</p>
}

function renderPage() {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="*" element={<TodayPage />} />
      </Routes>
      <Where />
    </>,
  )
}

describe('TodayPage', () => {
  it('loads the plan and starts studying', async () => {
    mockApi({
      'GET /api/stats/overview': overviewFixture(),
      'GET /api/decks': DECKS_DEFAULT,
      'GET /api/stats/forecast': FORECAST_TOMORROW,
      'GET /api/settings': settings,
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^Study now/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('/study')
  })

  it('shows the error state and retries', async () => {
    let fail = true
    const api = mockApi({
      'GET /api/stats/overview': () =>
        fail ? reply(500, { detail: { code: 'unknown', message: 'x' } }) : overviewFixture(),
      'GET /api/decks': DECKS_DEFAULT,
      'GET /api/stats/forecast': FORECAST_TOMORROW,
      'GET /api/settings': settings,
    })
    renderPage()
    expect(await screen.findByText("Couldn't load today's plan")).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: /^Study now/ })).toBeInTheDocument()
    expect(api.count('GET /api/decks')).toBeGreaterThan(1)
  })

  it('first time: preselects the level from settings and adds a starter deck', async () => {
    const api = mockApi({
      'GET /api/stats/overview': overviewFixture({ reviews: 0 }),
      'GET /api/decks': [],
      'GET /api/stats/forecast': [],
      'GET /api/settings': settings,
      'GET /api/library': libraryFixture(),
      'POST /api/library/work-basic/install': reply(201, { ...DECKS_DEFAULT[0], id: 50 }),
    })
    renderPage()
    expect(await screen.findByRole('radio', { name: /Basic/ })).toBeChecked()
    const add = await screen.findByRole('button', { name: 'Add First week at work' })
    await userEvent.click(add)
    await waitFor(() => expect(api.count('POST /api/library/work-basic/install')).toBe(1))
  })
})
