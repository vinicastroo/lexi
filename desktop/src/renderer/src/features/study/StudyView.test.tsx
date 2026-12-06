import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { setLanguage } from '@/i18n'
import {
  CARD_LONG,
  CARD_MINIMAL,
  CARD_REVIEW,
  COUNTS,
  FRONT_NEW,
  LONG_BACK,
  makeNext,
  NOTHING_DUE,
  NOW,
} from './fixtures'
import { StudyView, type StudyViewProps } from './StudyView'

function props(overrides: Partial<StudyViewProps> = {}): StudyViewProps {
  return {
    status: 'ready',
    data: makeNext(FRONT_NEW),
    deckName: 'Work · Intermediate',
    flipped: false,
    answered: 4,
    canListen: true,
    now: NOW,
    onExit: vi.fn(),
    onFlip: vi.fn(),
    onAnswer: vi.fn(),
    onUndo: vi.fn(),
    onEdit: vi.fn(),
    onListen: vi.fn(),
    onRetry: vi.fn(),
    onBackToToday: vi.fn(),
    onAddCards: vi.fn(),
    ...overrides,
  }
}

describe('StudyView · front', () => {
  it('shows the word, its IPA, the New chip, the counts and the deck', () => {
    render(<StudyView {...props()} />)
    expect(screen.getByRole('heading', { level: 2, name: 'bring up' })).toBeInTheDocument()
    expect(screen.getByText('/brɪŋ ʌp/')).toBeInTheDocument()
    expect(screen.getByText('New', { selector: 'span.inline-flex' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Work · Intermediate')
    expect(screen.getByText('Learning')).toBeInTheDocument()
    expect(screen.queryByText('Again')).not.toBeInTheDocument()
  })

  it('has no New chip on a card seen before and says "All decks" with no deck', () => {
    render(<StudyView {...props({ data: makeNext(CARD_REVIEW), deckName: null })} />)
    expect(screen.queryByText('New', { selector: 'span.inline-flex' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('All decks')
  })

  it('Show answer carries the Space hint and flips', async () => {
    const onFlip = vi.fn()
    render(<StudyView {...props({ onFlip })} />)
    const button = screen.getByRole('button', { name: /Show answer/ })
    expect(within(button).getByText('Space')).toBeInTheDocument()
    await userEvent.click(button)
    expect(onFlip).toHaveBeenCalledOnce()
  })

  it('sizes the word by its length', () => {
    const { rerender } = render(<StudyView {...props()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-word')
    rerender(<StudyView {...props({ data: makeNext(CARD_LONG) })} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-heading')
  })

  it('Listen is disabled with its reason when there is no voice', () => {
    render(<StudyView {...props({ canListen: false })} />)
    const listen = screen.getByRole('button', { name: /Listen/ })
    expect(listen).toBeDisabled()
    expect(listen).toHaveAccessibleDescription('No English voice installed on this computer.')
  })

  it('Listen plays and shows the playing state without changing its label', async () => {
    const onListen = vi.fn()
    render(<StudyView {...props({ onListen, listening: true })} />)
    const listen = screen.getByRole('button', { name: /Listen/ })
    expect(listen).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(listen)
    expect(onListen).toHaveBeenCalled()
  })

  it('wires Exit, Undo and Edit', async () => {
    const p = props()
    render(<StudyView {...p} />)
    await userEvent.click(screen.getByRole('button', { name: /Exit/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Undo last answer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit this card' }))
    expect(p.onExit).toHaveBeenCalled()
    expect(p.onUndo).toHaveBeenCalled()
    expect(p.onEdit).toHaveBeenCalled()
  })

  it('reports the session progress to screen readers', () => {
    render(
      <StudyView
        {...props({ answered: 12, data: makeNext(FRONT_NEW, { new: 4, learning: 2, review: 6 }) })}
      />,
    )
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAccessibleName('Session progress: 12 of 24 cards')
    expect(bar).toHaveAttribute('aria-valuenow', '0.5')
  })
})

describe('StudyView · back', () => {
  it('shows the meaning, the example and the notes, with four rating buttons and their intervals', () => {
    render(<StudyView {...props({ data: makeNext(CARD_REVIEW), flipped: true })} />)
    expect(screen.getByText('ficar sem; esgotar')).toBeInTheDocument()
    expect(screen.getByText(/We ran out of coffee/)).toBeInTheDocument()
    const again = screen.getByRole('button', { name: /Again/ })
    expect(again).toHaveTextContent('10m')
    expect(screen.getByRole('button', { name: /Hard/ })).toHaveTextContent('1d')
    expect(screen.getByRole('button', { name: /Good/ })).toHaveTextContent('3d')
    expect(screen.getByRole('button', { name: /Easy/ })).toHaveTextContent('8d')
    expect(screen.queryByRole('button', { name: /Show answer/ })).not.toBeInTheDocument()
  })

  it('formats the intervals in Portuguese', () => {
    setLanguage('pt-BR')
    render(<StudyView {...props({ data: makeNext(CARD_REVIEW), flipped: true })} />)
    expect(screen.getByRole('button', { name: /De novo/ })).toHaveTextContent('10 min')
    expect(screen.getByRole('button', { name: /Bom/ })).toHaveTextContent('3 dias')
  })

  it('answers with the rating of the pressed button', async () => {
    const onAnswer = vi.fn()
    render(<StudyView {...props({ data: makeNext(CARD_REVIEW), flipped: true, onAnswer })} />)
    await userEvent.click(screen.getByRole('button', { name: /Hard/ }))
    await userEvent.click(screen.getByRole('button', { name: /Easy/ }))
    expect(onAnswer.mock.calls).toEqual([[2], [4]])
  })

  it('shows only the meaning when the card has no example, notes or IPA', () => {
    render(<StudyView {...props({ data: makeNext(CARD_MINIMAL), flipped: true })} />)
    expect(screen.getByText('prazo final')).toBeInTheDocument()
    expect(screen.queryByText('Notes')).not.toBeInTheDocument()
    expect(screen.queryByRole('blockquote')).not.toBeInTheDocument()
  })

  it('keeps a very long back inside a scrolling card', () => {
    render(<StudyView {...props({ data: makeNext(CARD_LONG), flipped: true })} />)
    const text = screen.getByText(LONG_BACK)
    expect(text).toBeInTheDocument()
    expect(text.closest('div.overflow-y-auto')).not.toBeNull()
  })

  it('the pressed rating looks pressed, and shows loading only when the save is slow', () => {
    const { rerender } = render(
      <StudyView {...props({ data: makeNext(CARD_REVIEW), flipped: true, savingRating: 3 })} />,
    )
    const good = screen.getByRole('button', { name: /Good/ })
    expect(good).toHaveAttribute('data-pressed')
    expect(good).not.toHaveAttribute('aria-busy')
    rerender(
      <StudyView
        {...props({
          data: makeNext(CARD_REVIEW),
          flipped: true,
          savingRating: 3,
          slowSaving: true,
        })}
      />,
    )
    expect(screen.getByRole('button', { name: /Good/ })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: /Again/ })).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('button', { name: 'Undo last answer' })).toBeDisabled()
  })
})

describe('StudyView · system states', () => {
  it('nothing due: says when the next card comes and offers a way out', async () => {
    const p = props({ data: NOTHING_DUE, answered: 0 })
    render(<StudyView {...p} />)
    expect(screen.getByText('Nothing to review right now')).toBeInTheDocument()
    expect(screen.getByText('Next card in 2h 14m')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to Today' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add cards' }))
    expect(p.onBackToToday).toHaveBeenCalled()
    expect(p.onAddCards).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /Show answer/ })).not.toBeInTheDocument()
  })

  it('nothing due and nothing scheduled: suggests adding cards', () => {
    render(<StudyView {...props({ data: { ...NOTHING_DUE, next_due_at: null } })} />)
    expect(screen.getByText('Add cards to keep your English growing.')).toBeInTheDocument()
  })

  it('shows the countdown in days when it is far away', () => {
    const far = {
      ...NOTHING_DUE,
      next_due_at: new Date(NOW.getTime() + 49 * 3_600_000).toISOString(),
    }
    render(<StudyView {...props({ data: far })} />)
    expect(screen.getByText('Next card in 2d 1h')).toBeInTheDocument()
  })

  it('first load: a skeleton in the final layout, no answer buttons', () => {
    const { container } = render(
      <StudyView {...props({ status: 'loading', data: null, deckName: undefined })} />,
    )
    expect(container.querySelector('[aria-busy]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /Show answer/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exit/ })).toBeEnabled()
  })

  it("couldn't load: the error sits in the card area with Try again", async () => {
    const p = props({ status: 'error', data: null })
    render(<StudyView {...p} />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load your next card")
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(p.onRetry).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Exit/ })).toBeInTheDocument()
  })

  it('counts use the formatted numbers', () => {
    render(<StudyView {...props({ data: makeNext(FRONT_NEW, { ...COUNTS, review: 4321 }) })} />)
    expect(screen.getByText('4,321')).toBeInTheDocument()
  })
})
