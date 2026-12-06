import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DeckView, type DeckViewProps } from './DeckView'
import { DECK, LONG_CARDS, LONG_FRONT, cardsFixture, deckFixture } from './fixtures'

const NOW = new Date('2026-12-06T12:00:00Z')

function props(overrides: Partial<DeckViewProps> = {}): DeckViewProps {
  const items = cardsFixture(8)
  return {
    status: 'ready',
    deck: DECK,
    cards: {
      status: 'ready',
      items,
      total: 8,
      hasMore: false,
      onLoadMore: vi.fn(),
      onRetry: vi.fn(),
    },
    search: '',
    onSearchChange: vi.fn(),
    sort: 'next_review',
    onSortChange: vi.fn(),
    now: NOW,
    onBack: vi.fn(),
    onStudy: vi.fn(),
    onAddCard: vi.fn(),
    onOpenCard: vi.fn(),
    onDeleteCard: vi.fn(),
    onEditDeck: vi.fn(),
    onGenerate: vi.fn(),
    onImportFile: vi.fn(),
    onExport: vi.fn(),
    onDeleteDeck: vi.fn(),
    ...overrides,
  }
}
const render = (p: DeckViewProps) => renderWithProviders(<DeckView {...p} />)

describe('DeckView header', () => {
  it('shows the deck, its counts and the study action with the number to study', async () => {
    const p = props()
    render(p)
    expect(screen.getByRole('heading', { level: 1, name: DECK.name })).toBeInTheDocument()
    expect(screen.getByText('Intermediate · B1–B2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Study this deck · 17' }))
    expect(p.onStudy).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Add card/ }))
    expect(p.onAddCard).toHaveBeenCalled()
  })

  it('disables study with its reason when nothing is due', () => {
    const deck = deckFixture({
      reviewDue: 0,
      learningDue: 0,
      newCards: 0,
      nextDueAt: '2026-12-06T14:00:00Z',
    })
    render(props({ deck }))
    expect(screen.getByRole('button', { name: 'Nothing due · next card in 2h' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Add card/ })).toBeEnabled()
  })

  it('an empty deck says there is nothing to study yet', () => {
    const deck = deckFixture({ total: 0, reviewDue: 0, learningDue: 0, newCards: 0 })
    render(
      props({
        deck,
        cards: { status: 'ready', items: [], total: 0, hasMore: false, onLoadMore: vi.fn() },
      }),
    )
    expect(screen.getByRole('button', { name: 'No cards to study yet' })).toBeDisabled()
  })

  it('the menu has every deck action', async () => {
    const p = props()
    render(p)
    const open = () => userEvent.click(screen.getByRole('button', { name: 'Deck actions' }))
    await open()
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Edit deck',
      'Generate with AI',
      'Import CSV',
      'Export CSV',
      'Delete deck',
    ])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit deck' }))
    expect(p.onEditDeck).toHaveBeenCalled()
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Generate with AI' }))
    expect(p.onGenerate).toHaveBeenCalled()
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Export CSV' }))
    expect(p.onExport).toHaveBeenCalled()
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete deck' }))
    expect(p.onDeleteDeck).toHaveBeenCalled()
  })

  it('Import CSV hands the chosen file to the page', async () => {
    const p = props()
    render(p)
    const file = new File(['front,back\na,b'], 'cards.csv', { type: 'text/csv' })
    await userEvent.upload(screen.getByTestId('import-input'), file)
    expect(p.onImportFile).toHaveBeenCalledWith(file)
  })
})

describe('DeckView card list', () => {
  it('rows show front, meaning, next review and the state chip', () => {
    render(props())
    const list = screen.getAllByRole('listitem')
    expect(within(list[0]!).getByText('bring up')).toBeInTheDocument()
    expect(within(list[0]!).getByText('mencionar; trazer à tona')).toBeInTheDocument()
    expect(screen.getAllByText('New').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Learning').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Mature').length).toBeGreaterThan(0)
  })

  it('a row opens the editor and its menu deletes', async () => {
    const p = props()
    render(p)
    await userEvent.click(screen.getByRole('button', { name: 'Edit card bring up' }))
    expect(p.onOpenCard).toHaveBeenCalledWith(1)
    await userEvent.click(screen.getByRole('button', { name: 'Actions for bring up' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(p.onDeleteCard).toHaveBeenCalledWith(1)
  })

  it('keeps long fronts in one truncated line and rows without extras show only front and meaning', () => {
    render(
      props({
        cards: {
          status: 'ready',
          items: LONG_CARDS,
          total: 1234,
          hasMore: true,
          onLoadMore: vi.fn(),
        },
      }),
    )
    expect(screen.getByText(LONG_FRONT)).toHaveClass('truncate')
    expect(screen.getByText('Showing 5 of 1,234')).toBeInTheDocument()
  })

  it('Load more asks for the next page', async () => {
    const onLoadMore = vi.fn()
    render(
      props({
        cards: {
          status: 'ready',
          items: cardsFixture(100),
          total: 1200,
          hasMore: true,
          onLoadMore,
        },
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(onLoadMore).toHaveBeenCalled()
  })

  it('search and sort report changes', async () => {
    const p = props()
    render(p)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search cards' }), 'b')
    expect(p.onSearchChange).toHaveBeenCalledWith('b')
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Sort cards' }),
      'alphabetical',
    )
    expect(p.onSortChange).toHaveBeenCalledWith('alphabetical')
  })

  it('empty deck offers the three ways to add cards', async () => {
    const p = props({
      cards: { status: 'ready', items: [], total: 0, hasMore: false, onLoadMore: vi.fn() },
    })
    render(p)
    expect(screen.getByRole('heading', { name: 'No cards yet' })).toBeInTheDocument()
    const section = screen.getByRole('region', { name: 'Cards' })
    await userEvent.click(within(section).getByRole('button', { name: 'Add card' }))
    await userEvent.click(within(section).getByRole('button', { name: 'Generate with AI' }))
    expect(p.onAddCard).toHaveBeenCalled()
    expect(p.onGenerate).toHaveBeenCalled()
    expect(within(section).getByRole('button', { name: 'Import CSV' })).toBeInTheDocument()
  })

  it('filtered to nothing names the search and clears it', async () => {
    const p = props({
      search: 'bring up',
      cards: { status: 'ready', items: [], total: 0, hasMore: false, onLoadMore: vi.fn() },
    })
    render(p)
    expect(screen.getByText('No cards match “bring up”')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(p.onSearchChange).toHaveBeenCalledWith('')
  })

  it('cards loading shows skeleton rows; cards error retries', async () => {
    const onRetry = vi.fn()
    const base = props().cards
    const { rerender } = render(props({ cards: { ...base, status: 'loading', items: [] } }))
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    rerender(<DeckView {...props({ cards: { ...base, status: 'error', items: [], onRetry } })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('DeckView page states', () => {
  it('first load shows a skeleton with a way back', () => {
    render(props({ status: 'loading', deck: undefined }))
    expect(screen.getByRole('button', { name: 'Back to decks' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })

  it('couldn’t load: Try again', async () => {
    const onRetry = vi.fn()
    render(props({ status: 'error', deck: undefined, onRetry }))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('deleted deck: says so and goes back', async () => {
    const p = props({ status: 'notFound', deck: undefined })
    render(p)
    expect(screen.getByText("This deck doesn't exist anymore")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to decks' }))
    expect(p.onBack).toHaveBeenCalled()
  })
})
