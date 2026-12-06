import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DecksPage } from './DecksPage'
import { DECKS_DEFAULT } from './fixtures'
import { mockApi, reply } from './mock-api'

vi.mock('@/features/ai', () => ({ GenerateDialog: () => null }))

const settings = { level: 'basic' }

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

const renderPage = () =>
  renderWithProviders(
    <>
      <Routes>
        <Route path="*" element={<DecksPage />} />
      </Routes>
      <Where />
    </>,
  )

describe('DecksPage', () => {
  it('lists decks, filters by search and opens a deck', async () => {
    mockApi({ 'GET /api/decks': DECKS_DEFAULT, 'GET /api/settings': settings })
    renderPage()
    await screen.findByRole('button', { name: /Job interview English/ })
    await userEvent.type(screen.getByRole('searchbox'), 'airport')
    expect(screen.queryByRole('button', { name: /Job interview English/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /At the airport/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('/decks/5')
  })

  it('/ focuses the search and N opens the New deck dialog', async () => {
    mockApi({ 'GET /api/decks': DECKS_DEFAULT, 'GET /api/settings': settings })
    renderPage()
    await screen.findByRole('searchbox')
    await userEvent.keyboard('/')
    expect(screen.getByRole('searchbox')).toHaveFocus()
    ;(document.activeElement as HTMLElement).blur()
    await userEvent.keyboard('n')
    expect(await screen.findByRole('dialog', { name: 'New deck' })).toBeInTheDocument()
  })

  it('creates a deck, clears the filters and refreshes the list', async () => {
    let decks = DECKS_DEFAULT
    const api = mockApi({
      'GET /api/decks': () => decks,
      'GET /api/settings': settings,
      'POST /api/decks': ({ request }) => {
        void request
        decks = [...decks, { ...DECKS_DEFAULT[0]!, id: 99, name: 'Podcast words' }]
        return reply(201, decks.at(-1))
      },
    })
    renderPage()
    await screen.findByRole('button', { name: /Job interview English/ })
    await userEvent.click(screen.getByRole('button', { name: 'New deck' }))
    await userEvent.type(await screen.findByLabelText('Name'), 'Podcast words')
    await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    await waitFor(() => expect(api.count('POST /api/decks')).toBe(1))
    expect(await screen.findByRole('button', { name: /Podcast words/ })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a failed save keeps the dialog and its values', async () => {
    mockApi({
      'GET /api/decks': DECKS_DEFAULT,
      'GET /api/settings': settings,
      'POST /api/decks': reply(500, { detail: { code: 'unknown', message: 'boom' } }),
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'New deck' }))
    await userEvent.type(await screen.findByLabelText('Name'), 'Keep me')
    await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Keep me')
  })

  it('first time: shows the welcome and installs a starter deck', async () => {
    const { libraryFixture } = await import('../library/fixtures')
    const api = mockApi({
      'GET /api/decks': [],
      'GET /api/settings': settings,
      'GET /api/library': libraryFixture(),
      'POST /api/library/work-basic/install': reply(201, DECKS_DEFAULT[0]),
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Add First week at work' }))
    await waitFor(() => expect(api.count('POST /api/library/work-basic/install')).toBe(1))
  })

  it('shows the error state', async () => {
    mockApi({ 'GET /api/decks': reply(500, { detail: { code: 'unknown', message: 'x' } }) })
    renderPage()
    expect(await screen.findByText("Couldn't load your decks")).toBeInTheDocument()
  })
})
