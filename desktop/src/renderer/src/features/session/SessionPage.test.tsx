import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { apiError, fakeEngine } from '../study/test-helpers'
import { NOTHING_DUE } from '../study/fixtures'
import { OVERVIEW, SUMMARY } from './fixtures'
import { SessionPage } from './SessionPage'

const SINCE = '2026-12-06T15:00:00.000Z'

function renderSession(state?: unknown) {
  return renderWithProviders(
    <Routes>
      <Route path="/study/done" element={<SessionPage />} />
      <Route path="/" element={<p>Today screen</p>} />
      <Route path="/decks" element={<p>Decks screen</p>} />
    </Routes>,
    { route: state === undefined ? '/study/done' : { pathname: '/study/done', state } },
  )
}

function engine(extra?: Parameters<typeof fakeEngine>[0]) {
  return fakeEngine((request) => {
    const custom = extra?.(request)
    if (custom) return custom
    if (request.path === '/api/stats/session') return { json: SUMMARY }
    if (request.path === '/api/stats/overview') return { json: OVERVIEW }
    if (request.path === '/api/study/next') {
      return {
        json: {
          ...NOTHING_DUE,
          next_due_at: new Date(Date.now() + 3 * 3_600_000 + 30_000).toISOString(),
        },
      }
    }
    return undefined
  })
}

describe('SessionPage', () => {
  it('opened directly, it goes back to Today', async () => {
    engine()
    renderSession()
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })

  it('reads the session since it started, for the deck, with the time in UTC', async () => {
    const { seen } = engine()
    renderSession({ since: SINCE, deckId: 3, deckColor: 'sky' })
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Nice! 24 cards done',
    )
    const request = seen.find((item) => item.path === '/api/stats/session')
    expect(request?.query.get('since')).toBe(SINCE)
    expect(request?.query.get('since')).toMatch(/Z$/)
    expect(request?.query.get('deck_id')).toBe('3')
  })

  it('shows the streak, the goal and the next review from the other endpoints', async () => {
    engine()
    renderSession({ since: SINCE })
    expect(await screen.findByText('6 day streak')).toBeInTheDocument()
    expect(await screen.findByText('Next review in 3h')).toBeInTheDocument()
    expect(screen.getByLabelText('Streak extended by one day')).toBeInTheDocument()
  })

  it("without the streak it still shows the session's numbers", async () => {
    engine((request) =>
      request.path === '/api/stats/overview' ? apiError(500, 'unknown') : undefined,
    )
    renderSession({ since: SINCE })
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Nice! 24 cards done',
    )
    expect(screen.queryByText(/day streak/)).not.toBeInTheDocument()
  })

  it('Try again reloads the summary when it failed', async () => {
    const user = userEvent.setup()
    let fail = true
    engine((request) => {
      if (request.path === '/api/stats/session' && fail) {
        fail = false
        return apiError(500, 'unknown')
      }
      return undefined
    })
    renderSession({ since: SINCE })
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Nice! 24 cards done')).toBeInTheDocument()
  })

  it('Back to Today, Study another deck and the keys go where they say', async () => {
    const user = userEvent.setup()
    engine()
    const first = renderSession({ since: SINCE })
    await user.click(await screen.findByRole('button', { name: 'Study another deck' }))
    expect(await screen.findByText('Decks screen')).toBeInTheDocument()
    first.unmount()

    engine()
    renderSession({ since: SINCE })
    await screen.findByRole('heading', { level: 1 })
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })

  it('Esc goes back to Today', async () => {
    const user = userEvent.setup()
    engine()
    renderSession({ since: SINCE })
    await screen.findByRole('heading', { level: 1 })
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })
})
