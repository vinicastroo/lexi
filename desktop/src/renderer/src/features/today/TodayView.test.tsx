import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DECKS_DEFAULT, deckFixture, manyDecks } from '../decks/fixtures'
import { overviewFixture, todayProps } from './fixtures'
import { TodayView } from './TodayView'

const render = (props: Parameters<typeof todayProps>[1] = {}, decks = DECKS_DEFAULT) =>
  renderWithProviders(<TodayView {...todayProps(decks, props)} />)

describe('TodayView', () => {
  it('greets, shows the goal, counts and the primary action', async () => {
    const onStudyNow = vi.fn()
    render({ onStudyNow })
    expect(screen.getByRole('heading', { level: 1, name: 'Good morning' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Daily goal' })).toHaveAttribute(
      'aria-valuenow',
      '12',
    )
    expect(screen.getByText('18 reviews to your daily goal')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Study now · \d+/ }))
    expect(onStudyNow).toHaveBeenCalled()
    expect(screen.getByText('Up next: 21 tomorrow')).toBeInTheDocument()
  })

  it('shows at most 6 decks and a link to all of them', async () => {
    const onSeeAllDecks = vi.fn()
    render({ onSeeAllDecks }, manyDecks(40))
    expect(screen.getAllByRole('button', { name: /\d cards/ })).toHaveLength(6)
    await userEvent.click(screen.getByRole('button', { name: 'See all decks (40)' }))
    expect(onSeeAllDecks).toHaveBeenCalled()
  })

  it('opens a deck from its tile', async () => {
    const onOpenDeck = vi.fn()
    render({ onOpenDeck }, [deckFixture({ id: 7, name: 'Only deck' })])
    await userEvent.click(screen.getByRole('button', { name: /Only deck/ }))
    expect(onOpenDeck).toHaveBeenCalledWith(7)
  })

  it('all done: complete ring, next review and "Add new cards"', async () => {
    const onAddCards = vi.fn()
    const done = DECKS_DEFAULT.map((d) =>
      deckFixture({
        id: d.id,
        name: d.name,
        reviewDue: 0,
        learningDue: 0,
        newCards: 0,
        nextDueAt: '2026-12-06T15:00:00Z',
      }),
    )
    render({ onAddCards, overview: overviewFixture({ reviews: 34, goal: 30 }) }, done)
    expect(screen.getByText('All caught up!')).toBeInTheDocument()
    expect(screen.getByText('Next review in 3h')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Study now/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add new cards' }))
    expect(onAddCards).toHaveBeenCalled()
  })

  it('streak at risk says how to keep it', () => {
    render({
      overview: overviewFixture({ streak: { current: 12, studied_today: false, at_risk: true } }),
    })
    expect(screen.getByText('Study 1 card to keep your 12 day streak')).toBeInTheDocument()
  })

  it('streak 0 shows the start chip', () => {
    render({
      overview: overviewFixture({ streak: { current: 0, studied_today: false, at_risk: false } }),
    })
    expect(screen.getByText('Start a streak today')).toBeInTheDocument()
  })

  it('first time: welcome with level picker, starters and the other ways in', async () => {
    const onAdd = vi.fn()
    const onBrowseLibrary = vi.fn()
    const base = todayProps([])
    renderWithProviders(
      <TodayView {...base} welcome={{ ...base.welcome, onAdd, onBrowseLibrary }} />,
    )
    expect(screen.getByRole('heading', { name: 'Your English starts here' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Intermediate/ })).toBeChecked()
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(8)
    await userEvent.click(screen.getAllByRole('button', { name: /^Add / })[0]!)
    expect(onAdd).toHaveBeenCalledWith('work-intermediate')
    await userEvent.click(screen.getByRole('button', { name: 'Browse the library' }))
    expect(onBrowseLibrary).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Create a deck' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generate with AI' })).toBeInTheDocument()
  })

  it('welcome: starters loading and error states', async () => {
    const onRetryStarters = vi.fn()
    const base = todayProps([])
    const { rerender } = renderWithProviders(
      <TodayView
        {...base}
        welcome={{ ...base.welcome, startersStatus: 'loading', starters: [] }}
      />,
    )
    expect(screen.queryByRole('button', { name: /^Add / })).not.toBeInTheDocument()
    rerender(
      <TodayView
        {...base}
        welcome={{ ...base.welcome, startersStatus: 'error', onRetryStarters }}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetryStarters).toHaveBeenCalled()
  })

  it('loading keeps a skeleton, error offers Try again', async () => {
    const onRetry = vi.fn()
    const base = todayProps()
    const { rerender } = renderWithProviders(<TodayView {...base} status="loading" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    rerender(<TodayView {...base} status="error" onRetry={onRetry} />)
    expect(screen.getByText("Couldn't load today's plan")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })
})
