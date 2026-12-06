import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { i18next, setLanguage } from '@/i18n'
import {
  NEXT_IN_3H,
  NOW,
  OVERVIEW,
  OVERVIEW_EARLIER,
  OVERVIEW_GOAL,
  SUMMARY,
  SUMMARY_FLAWLESS,
  SUMMARY_HUGE,
  SUMMARY_TOUGH,
} from './fixtures'
import { SessionView, type SessionViewProps } from './SessionView'

function props(overrides: Partial<SessionViewProps> = {}): SessionViewProps {
  return {
    summaryStatus: 'ready',
    summary: SUMMARY,
    overview: OVERVIEW,
    next: NEXT_IN_3H,
    deckColor: 'sky',
    now: NOW,
    reducedMotion: false,
    onBackToToday: vi.fn(),
    onStudyAnother: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  }
}

describe('SessionView · headline', () => {
  it('celebrates the count of cards', () => {
    render(<SessionView {...props()} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nice! 24 cards done')
  })

  it('has a singular form for one card', () => {
    expect(i18next.t('session:headline.nice', { count: 1 })).toBe('Nice! 1 card done')
    setLanguage('pt-BR')
    expect(i18next.t('session:headline.nice', { count: 1 })).toBe('Mandou bem! 1 card feito')
  })

  it('flawless', () => {
    render(<SessionView {...props({ summary: SUMMARY_FLAWLESS })} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Flawless! Not a single miss.',
    )
  })

  it('tough, without scolding', () => {
    render(<SessionView {...props({ summary: SUMMARY_TOUGH })} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      "Tough one. Those cards come back sooner, that's how they stick.",
    )
  })

  it('speaks Portuguese', () => {
    setLanguage('pt-BR')
    render(<SessionView {...props({ summary: SUMMARY_HUGE })} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Mandou bem! 1.234 cards feitos',
    )
    expect(screen.getByText('Voltar pra Hoje')).toBeInTheDocument()
  })
})

describe('SessionView · numbers', () => {
  it('shows reviewed, accuracy, time and new learned', () => {
    render(<SessionView {...props()} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Reviewed24')
    expect(items[1]).toHaveTextContent('Accuracy88%')
    expect(items[2]).toHaveTextContent('Time6m 42s')
    expect(items[3]).toHaveTextContent('New learned8')
  })

  it('a dash for accuracy when there were no answers', () => {
    render(
      <SessionView {...props({ summary: { ...SUMMARY, reviews: 0, again: 0, accuracy: null } })} />,
    )
    expect(screen.getByText('Session complete')).toBeInTheDocument()
    expect(screen.getByText('Accuracy').parentElement).toHaveTextContent('—')
  })

  it('formats big numbers per language', () => {
    render(<SessionView {...props({ summary: SUMMARY_HUGE })} />)
    expect(screen.getByText('1,234')).toBeInTheDocument()
    expect(screen.getByText('3h 12m')).toBeInTheDocument()
  })
})

describe('SessionView · streak, goal, next review', () => {
  it('shows the streak with +1 when this session extended it', () => {
    render(<SessionView {...props()} />)
    expect(screen.getByText('6 day streak')).toBeInTheDocument()
    expect(screen.getByLabelText('Streak extended by one day')).toHaveTextContent('+1')
    expect(screen.queryByText('Daily goal reached')).not.toBeInTheDocument()
  })

  it('no +1 when the streak was already extended earlier today', () => {
    render(<SessionView {...props({ overview: OVERVIEW_EARLIER })} />)
    expect(screen.getByText('6 day streak')).toBeInTheDocument()
    expect(screen.queryByLabelText('Streak extended by one day')).not.toBeInTheDocument()
    expect(screen.queryByText('Daily goal reached')).not.toBeInTheDocument()
  })

  it('announces the daily goal the first time it is reached', () => {
    render(<SessionView {...props({ overview: OVERVIEW_GOAL })} />)
    expect(screen.getByText('Daily goal reached')).toBeInTheDocument()
    const ring = screen.getByRole('progressbar', { name: 'Daily goal progress' })
    expect(ring).toHaveAttribute('aria-valuenow', '30')
    expect(ring).toHaveAttribute('aria-valuemax', '30')
  })

  it('the goal ring shows today’s progress', () => {
    render(<SessionView {...props()} />)
    expect(screen.getByRole('progressbar', { name: 'Daily goal progress' })).toHaveAttribute(
      'aria-valuenow',
      '24',
    )
    expect(screen.getByText(/24 of 30 cards today/)).toBeInTheDocument()
  })

  it('says when the next review comes', () => {
    render(<SessionView {...props()} />)
    expect(screen.getByText('Next review in 3h')).toBeInTheDocument()
  })

  it('says how many are still due, or that all is caught up', () => {
    const { rerender } = render(<SessionView {...props({ next: { dueAt: null, remaining: 5 } })} />)
    expect(screen.getByText('5 more cards are due now')).toBeInTheDocument()
    rerender(<SessionView {...props({ next: { dueAt: null, remaining: 1 } })} />)
    expect(screen.getByText('1 more card is due now')).toBeInTheDocument()
    rerender(<SessionView {...props({ next: { dueAt: null, remaining: 0 } })} />)
    expect(screen.getByText('All caught up for now')).toBeInTheDocument()
  })

  it("couldn't load the streak: the session numbers stay, the streak and goal go", () => {
    render(<SessionView {...props({ overview: null })} />)
    expect(screen.getByText('Reviewed')).toBeInTheDocument()
    expect(screen.queryByText(/day streak/)).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByText('Next review in 3h')).toBeInTheDocument()
  })

  it('without overview and next review the card is gone, the actions stay', () => {
    render(<SessionView {...props({ overview: null, next: null })} />)
    expect(screen.queryByText('Daily goal')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to Today' })).toBeInTheDocument()
  })
})

describe('SessionView · actions and states', () => {
  it('Back to Today is the primary action; Study another deck is secondary', async () => {
    const p = props()
    render(<SessionView {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Back to Today' }))
    await userEvent.click(screen.getByRole('button', { name: 'Study another deck' }))
    expect(p.onBackToToday).toHaveBeenCalled()
    expect(p.onStudyAnother).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Back to Today' })).toHaveClass('bg-primary')
  })

  it('draws the burst, and none under reduced motion', () => {
    const { container, rerender } = render(<SessionView {...props()} />)
    expect(container.querySelectorAll('.lexi-burst-piece').length).toBe(18)
    rerender(<SessionView {...props({ reducedMotion: true })} />)
    expect(container.querySelector('[data-burst]')).toBeNull()
  })

  it('the burst and the mascot are decorative', () => {
    const { container } = render(<SessionView {...props()} />)
    expect(container.querySelector('[data-burst]')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('[data-mascot="cheer"]')).toHaveAttribute('aria-hidden', 'true')
  })

  it('first load: skeletons in the final layout, actions already there', () => {
    render(
      <SessionView
        {...props({ summaryStatus: 'loading', summary: undefined, overview: null, next: null })}
      />,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to Today' })).toBeInTheDocument()
  })

  it("couldn't load the numbers: Try again, and the way out stays", async () => {
    const p = props({ summaryStatus: 'error', summary: undefined })
    render(<SessionView {...p} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Session complete')
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load your session numbers")
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(p.onRetry).toHaveBeenCalled()
  })
})
