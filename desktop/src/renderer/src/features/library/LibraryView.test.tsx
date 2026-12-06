import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { libraryFixture, libraryFixturePt } from './fixtures'
import { LibraryView, type LibraryViewProps } from './LibraryView'
import { sectionsOf } from './sections'

function props(overrides: Partial<LibraryViewProps> = {}): LibraryViewProps {
  return {
    status: 'ready',
    decks: libraryFixture(['work-basic']),
    level: 'all',
    onLevelChange: vi.fn(),
    onAdd: vi.fn(),
    onOpenDeck: vi.fn(),
    ...overrides,
  }
}
const render = (p: LibraryViewProps) => renderWithProviders(<LibraryView {...p} />)

describe('LibraryView', () => {
  it('shows 8 environments with 3 decks each', () => {
    render(props())
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(8)
    expect(screen.getAllByRole('article')).toHaveLength(24)
    expect(screen.getByText('24 ready decks. Add one and start studying.')).toBeInTheDocument()
  })

  it('a tile has level, CEFR, card count and sample words', () => {
    render(props())
    const tile = screen.getByRole('article', { name: 'Meetings, emails and interviews' })
    expect(within(tile).getByText(/Intermediate · B1–B2/)).toBeInTheDocument()
    expect(within(tile).getByText('15 cards')).toBeInTheDocument()
    expect(within(tile).getByText(/follow up on · bring up · touch base/)).toBeInTheDocument()
  })

  it('Add calls back with the key; an added deck shows Added and Open deck', async () => {
    const p = props()
    render(p)
    await userEvent.click(
      screen.getByRole('button', { name: 'Add Meetings, emails and interviews' }),
    )
    expect(p.onAdd).toHaveBeenCalledWith('work-intermediate')
    const added = screen.getByRole('article', { name: 'First week at work' })
    expect(within(added).getByText('Added')).toBeInTheDocument()
    expect(within(added).queryByRole('button', { name: /^Add/ })).not.toBeInTheDocument()
    await userEvent.click(within(added).getByRole('button', { name: 'Open deck' }))
    expect(p.onOpenDeck).toHaveBeenCalledWith(1)
  })

  it('the adding tile keeps its button and ignores clicks', async () => {
    const p = props({ addingKey: 'work-intermediate' })
    render(p)
    const button = screen.getByRole('button', { name: 'Add Meetings, emails and interviews' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(button)
    expect(p.onAdd).not.toHaveBeenCalled()
  })

  it('a level filter shows one tile per environment with the environment on the tile', async () => {
    const p = props({ level: 'basic' })
    render(p)
    expect(screen.getAllByRole('article')).toHaveLength(8)
    expect(screen.getByRole('radio', { name: 'Basic' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Advanced' }))
    expect(p.onLevelChange).toHaveBeenCalledWith('advanced')
  })

  it('shows long Portuguese names in full', () => {
    render(props({ decks: libraryFixturePt() }))
    expect(screen.getByText('Negociação e liderança no trabalho')).toBeInTheDocument()
  })

  it('loading and error states', async () => {
    const onRetry = vi.fn()
    const p = props({ status: 'loading', decks: undefined })
    const { rerender } = render(p)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    rerender(<LibraryView {...p} status="error" onRetry={onRetry} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('sectionsOf', () => {
  it('orders levels inside each environment', () => {
    const [work] = sectionsOf(libraryFixture().reverse(), 'all')
    expect(work?.decks.map((d) => d.level)).toEqual(['basic', 'intermediate', 'advanced'])
  })
})
