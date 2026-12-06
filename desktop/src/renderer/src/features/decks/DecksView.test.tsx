import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { libraryFixture } from '../library/fixtures'
import { DecksView, type DecksViewProps } from './DecksView'
import { DECKS_DEFAULT, EMPTY_DECK, manyDecks } from './fixtures'

function props(overrides: Partial<DecksViewProps> = {}): DecksViewProps {
  return {
    status: 'ready',
    decks: DECKS_DEFAULT,
    search: '',
    onSearchChange: vi.fn(),
    level: 'all',
    onLevelChange: vi.fn(),
    grouped: false,
    onGroupedChange: vi.fn(),
    welcome: {
      level: 'basic',
      onLevelChange: vi.fn(),
      starters: libraryFixture().slice(0, 3),
      startersStatus: 'ready',
      onAdd: vi.fn(),
      onBrowseLibrary: vi.fn(),
      onCreateDeck: vi.fn(),
      onGenerate: vi.fn(),
    },
    onOpenDeck: vi.fn(),
    onNewDeck: vi.fn(),
    onBrowseLibrary: vi.fn(),
    onGenerate: vi.fn(),
    ...overrides,
  }
}

const render = (p: DecksViewProps) => renderWithProviders(<DecksView {...p} />)

describe('DecksView', () => {
  it('shows a tile per deck and the three header actions', async () => {
    const p = props()
    render(p)
    expect(screen.getByText('10 decks')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'New deck' }))
    await userEvent.click(screen.getByRole('button', { name: 'Browse the library' }))
    await userEvent.click(screen.getByRole('button', { name: 'Generate with AI' }))
    expect(p.onNewDeck).toHaveBeenCalled()
    expect(p.onBrowseLibrary).toHaveBeenCalled()
    expect(p.onGenerate).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Job interview English/ }))
    expect(p.onOpenDeck).toHaveBeenCalledWith(2)
  })

  it('reports search, level and grouping changes', async () => {
    const p = props()
    render(p)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search decks' }), 'a')
    expect(p.onSearchChange).toHaveBeenCalledWith('a')
    await userEvent.click(screen.getByRole('radio', { name: 'Advanced' }))
    expect(p.onLevelChange).toHaveBeenCalledWith('advanced')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Group by environment' }))
    expect(p.onGroupedChange).toHaveBeenCalledWith(true)
  })

  it('filters by search and clears it from the empty result', async () => {
    const p = props({ search: 'idioms' })
    render(p)
    expect(screen.getByText('No decks match “idioms”')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(p.onSearchChange).toHaveBeenCalledWith('')
  })

  it('a level with no decks offers to clear the filters', async () => {
    const p = props({ decks: [EMPTY_DECK], level: 'advanced' })
    render(p)
    expect(screen.getByText('No decks at this level yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(p.onLevelChange).toHaveBeenCalledWith('all')
  })

  it('groups by environment with custom decks under Other', () => {
    render(props({ grouped: true }))
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings[0]).toMatch(/^Work/)
    expect(headings.at(-1)).toMatch(/^Other/)
  })

  it('renders 60 decks and outlines the new one', () => {
    render(props({ decks: manyDecks(60), highlightId: 100 }))
    expect(screen.getAllByRole('button', { name: /cards/ })).toHaveLength(60)
    expect(document.getElementById('deck-100')).toHaveClass('ring-2')
  })

  it('shows the welcome when there are no decks', () => {
    render(props({ decks: [] }))
    expect(screen.getByRole('heading', { name: 'Your English starts here' })).toBeInTheDocument()
  })

  it('loading shows skeletons, error offers Try again', async () => {
    const p = props({ status: 'loading', decks: undefined })
    const { rerender } = render(p)
    expect(screen.getByRole('searchbox')).toBeDisabled()
    const onRetry = vi.fn()
    rerender(<DecksView {...p} status="error" onRetry={onRetry} />)
    await userEvent.click(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' }),
    )
    expect(onRetry).toHaveBeenCalled()
  })
})
