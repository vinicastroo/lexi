import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui'
import { renderWithProviders } from '@/test/utils'
import { mockApi, reply, type Handler } from '../decks/mock-api'
import { DECK, cardsFixture } from './fixtures'
import { DeckPage } from './DeckPage'

vi.mock('@/features/card-editor', () => ({
  CardEditorDialog: ({ open, cardId }: { open: boolean; cardId?: number }) =>
    open ? (
      <div role="dialog" aria-label="editor">
        {cardId ? `edit ${cardId}` : 'new card'}
      </div>
    ) : null,
}))
vi.mock('@/features/ai', () => ({
  GenerateDialog: ({ open, deckId }: { open: boolean; deckId?: number }) =>
    open ? <div role="dialog" aria-label="generate">{`generate for ${deckId}`}</div> : null,
}))

function Where() {
  return <p data-testid="where">{useLocation().pathname + useLocation().search}</p>
}

function renderPage(path = '/decks/1') {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/decks/:deckId" element={<DeckPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route: path },
  )
}

const page = (items = cardsFixture(8), total = items.length, offset = 0) => ({
  items,
  total,
  offset,
  limit: 100,
})

function routes(extra: Record<string, Handler> = {}): Record<string, Handler> {
  return { 'GET /api/decks/1': DECK, 'GET /api/decks/1/cards': page(), ...extra }
}

beforeEach(() => {
  vi.spyOn(toast, 'success')
  vi.spyOn(toast, 'error')
})
afterEach(() => vi.restoreAllMocks())

describe('DeckPage', () => {
  it('loads the deck and its cards and starts studying this deck', async () => {
    mockApi(routes())
    renderPage()
    expect((await screen.findAllByRole('listitem')).length).toBeGreaterThan(0)
    await userEvent.click(await screen.findByRole('button', { name: 'Study this deck · 17' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/study?deck=1')
  })

  it('shows "not found" for a deleted deck and goes back to Decks', async () => {
    mockApi({
      'GET /api/decks/9': reply(404, { detail: { code: 'deck_not_found', message: 'x' } }),
    })
    renderPage('/decks/9')
    expect(await screen.findByText("This deck doesn't exist anymore")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to decks' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/decks')
  })

  it('a non-numeric id is not found too', async () => {
    mockApi({})
    renderPage('/decks/abc')
    expect(await screen.findByText("This deck doesn't exist anymore")).toBeInTheDocument()
  })

  it('couldn’t load: Try again refetches', async () => {
    let fail = true
    mockApi(
      routes({
        'GET /api/decks/1': () =>
          fail ? reply(500, { detail: { code: 'unknown', message: 'x' } }) : DECK,
      }),
    )
    renderPage()
    expect(
      await screen.findByText("Couldn't load this deck", {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: DECK.name })).toBeInTheDocument()
  })

  it('searches on the server after a pause and sorts', async () => {
    const api = mockApi(routes())
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    await userEvent.type(screen.getByRole('searchbox'), 'bring')
    await waitFor(() =>
      expect(
        api.calls.some((c) => c.path.endsWith('/cards') && c.search.get('q') === 'bring'),
      ).toBe(true),
    )
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort cards' }), 'newest')
    await waitFor(() => expect(api.calls.some((c) => c.search.get('sort') === 'newest')).toBe(true))
  })

  it('Load more fetches the next 100', async () => {
    const api = mockApi(
      routes({
        'GET /api/decks/1/cards': ({ search }) =>
          search.get('offset') === '0'
            ? page(cardsFixture(100), 130)
            : page(cardsFixture(30, 101), 130, 100),
      }),
    )
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    await waitFor(() => expect(screen.getByText('Showing 130 of 130')).toBeInTheDocument())
    expect(
      api.calls.filter((c) => c.path.endsWith('/cards')).map((c) => c.search.get('offset')),
    ).toEqual(['0', '100'])
  })

  it('N opens a new card, a row opens that card, / focuses search', async () => {
    mockApi(routes())
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    await userEvent.keyboard('/')
    expect(screen.getByRole('searchbox')).toHaveFocus()
    ;(document.activeElement as HTMLElement).blur()
    await userEvent.keyboard('n')
    expect(await screen.findByRole('dialog', { name: 'editor' })).toHaveTextContent('new card')
    await userEvent.keyboard('{Escape}')
  })

  it('opens the editor for a clicked card', async () => {
    mockApi(routes())
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit card bring up' }))
    expect(screen.getByRole('dialog', { name: 'editor' })).toHaveTextContent('edit 1')
  })

  it('deletes a card with an Undo that restores it', async () => {
    const api = mockApi(
      routes({ 'DELETE /api/cards/1': reply(204), 'POST /api/cards/1/restore': { id: 1 } }),
    )
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for bring up' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Card deleted', expect.anything()),
    )
    const action = vi.mocked(toast.success).mock.calls[0]?.[1]?.action
    expect(action?.label).toBe('Undo')
    action?.onClick()
    await waitFor(() => expect(api.count('POST /api/cards/1/restore')).toBe(1))
  })

  it('imports a CSV: progress, then the result with skipped lines', async () => {
    const api = mockApi(
      routes({
        'POST /api/decks/1/import': {
          imported: 2,
          skipped: 1,
          errors: [{ line: 3, message: 'Duplicate', reason: 'duplicate' }],
        },
      }),
    )
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    await userEvent.upload(
      screen.getByTestId('import-input'),
      new File(['front,back\na,b\nc,d\ne,f'], 'cards.csv', { type: 'text/csv' }),
    )
    expect(await screen.findByText(/Imported 2 · skipped 1 duplicate/)).toBeInTheDocument()
    expect(api.count('POST /api/decks/1/import')).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a failed import shows the reason in the dialog', async () => {
    mockApi(
      routes({
        'POST /api/decks/1/import': reply(400, { detail: { code: 'invalid_csv', message: 'x' } }),
      }),
    )
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    await userEvent.upload(screen.getByTestId('import-input'), new File(['x'], 'bad.csv'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t read that CSV file'.replace('’', "'"),
    )
  })

  it('exports the CSV through an object URL with the server file name', async () => {
    const create = vi.fn(() => 'blob:x')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    mockApi(
      routes({
        'GET /api/decks/1/export': reply(200, 'front,back\na,b', {
          'content-disposition': 'attachment; filename="meetings.csv"',
        }),
      }),
    )
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Deck actions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Export CSV' }))
    await waitFor(() => expect(click).toHaveBeenCalled())
    expect(create).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Saved meetings.csv')
  })

  it('deletes the deck after confirming, then goes to Decks', async () => {
    const api = mockApi(routes({ 'DELETE /api/decks/1': reply(204) }))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Deck actions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete deck' }))
    expect(await screen.findByRole('dialog', { name: /Delete “Meetings/ })).toHaveTextContent(
      '15 cards',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Delete deck' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/decks'))
    expect(api.count('DELETE /api/decks/1')).toBe(1)
  })

  it('edits the deck in the same dialog as New deck', async () => {
    const api = mockApi(routes({ 'PATCH /api/decks/1': DECK }))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Deck actions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit deck' }))
    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue(DECK.name)
    await userEvent.clear(name)
    await userEvent.type(name, 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.count('PATCH /api/decks/1')).toBe(1))
    expect(await api.calls.find((c) => c.method === 'PATCH')!.request.json()).toMatchObject({
      name: 'Renamed',
    })
  })

  it('opens Generate with AI for this deck', async () => {
    mockApi(routes())
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Deck actions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Generate with AI' }))
    expect(screen.getByRole('dialog', { name: 'generate' })).toHaveTextContent('generate for 1')
  })
})
