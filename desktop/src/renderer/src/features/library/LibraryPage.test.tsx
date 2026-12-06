import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui'
import { renderWithProviders } from '@/test/utils'
import { DECKS_DEFAULT } from '../decks/fixtures'
import { mockApi, reply } from '../decks/mock-api'
import { libraryFixture } from './fixtures'
import { LibraryPage } from './LibraryPage'

function Where() {
  return <p data-testid="where">{useLocation().pathname + useLocation().search}</p>
}
const renderPage = () =>
  renderWithProviders(
    <>
      <Routes>
        <Route path="*" element={<LibraryPage />} />
      </Routes>
      <Where />
    </>,
  )

afterEach(() => vi.restoreAllMocks())

describe('LibraryPage', () => {
  it('starts on the level from Settings and asks for names in the UI language', async () => {
    const api = mockApi({
      'GET /api/library': libraryFixture(),
      'GET /api/settings': { level: 'advanced' },
    })
    renderPage()
    await screen.findAllByRole('article')
    expect(screen.getByRole('radio', { name: 'Advanced' })).toBeChecked()
    expect(api.calls.find((c) => c.path === '/api/library')?.search.get('lang')).toBe('en')
  })

  it('adds a deck, announces it with "Study now" and refreshes the library', async () => {
    const success = vi.spyOn(toast, 'success')
    let installed = false
    const api = mockApi({
      'GET /api/settings': { level: 'intermediate' },
      'GET /api/library': () => libraryFixture(installed ? ['work-intermediate'] : []),
      'POST /api/library/work-intermediate/install': () => {
        installed = true
        return reply(201, {
          ...DECKS_DEFAULT[0],
          id: 77,
          name: 'Work · Intermediate',
          counts: { ...DECKS_DEFAULT[0]!.counts, total: 15 },
        })
      },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^Add Meetings/ }))
    await waitFor(() => expect(success).toHaveBeenCalled())
    expect(success.mock.calls[0]?.[0]).toBe('Work · Intermediate added. 15 new cards')
    const action = success.mock.calls[0]?.[1]?.action
    expect(action?.label).toBe('Study now')
    action?.onClick()
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/study?deck=77'))
    await waitFor(() => expect(api.count('GET /api/library')).toBeGreaterThan(1))
    expect(await screen.findByRole('button', { name: 'Open deck' })).toBeInTheDocument()
  })

  it('handles 409 already_installed by offering to open the existing deck', async () => {
    const info = vi.spyOn(toast, 'info')
    mockApi({
      'GET /api/settings': { level: 'intermediate' },
      'GET /api/library': libraryFixture(),
      'POST /api/library/work-intermediate/install': reply(409, {
        detail: { code: 'already_installed', message: 'x', deck_id: 5 },
      }),
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^Add Meetings/ }))
    await waitFor(() => expect(info).toHaveBeenCalled())
    expect(info.mock.calls[0]?.[0]).toBe('You already added this deck.')
    info.mock.calls[0]?.[1]?.action?.onClick()
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/decks/5'))
  })

  it('a failed add keeps the tile and offers Try again in the toast', async () => {
    const error = vi.spyOn(toast, 'error')
    const api = mockApi({
      'GET /api/settings': { level: 'intermediate' },
      'GET /api/library': libraryFixture(),
      'POST /api/library/work-intermediate/install': reply(500, {
        detail: { code: 'unknown', message: 'x' },
      }),
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^Add Meetings/ }))
    await waitFor(() => expect(error).toHaveBeenCalled())
    expect(error.mock.calls[0]?.[1]?.action?.label).toBe('Try again')
    error.mock.calls[0]?.[1]?.action?.onClick()
    await waitFor(() => expect(api.count('POST /api/library/work-intermediate/install')).toBe(2))
    expect(screen.getByRole('button', { name: /^Add Meetings/ })).toBeInTheDocument()
  })

  it('shows an error with Try again when the library fails', async () => {
    let fail = true
    mockApi({
      'GET /api/settings': { level: 'basic' },
      'GET /api/library': () =>
        fail ? reply(500, { detail: { code: 'unknown', message: 'x' } }) : libraryFixture(),
    })
    renderPage()
    expect(await screen.findByText("Couldn't load the library")).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findAllByRole('article')).toHaveLength(8)
  })
})
