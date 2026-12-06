import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { setLanguage } from '@/i18n'
import {
  ACTIVITY,
  ACTIVITY_EMPTY,
  FORECAST,
  FORECAST_EMPTY,
  HARDEST,
  OVERVIEW,
  OVERVIEW_EMPTY,
  OVERVIEW_MANY,
} from './fixtures'
import { formatDay } from './heatmap'
import { StatsView, type StatsViewProps } from './StatsView'

function props(overrides: Partial<StatsViewProps> = {}): StatsViewProps {
  return {
    overview: { status: 'ready', data: OVERVIEW },
    activity: { status: 'ready', data: ACTIVITY },
    forecast: { status: 'ready', data: FORECAST },
    hardest: { status: 'ready', data: HARDEST },
    onStudyNow: vi.fn(),
    ...overrides,
  }
}

describe('StatsView · tiles', () => {
  it('shows streak with its best, reviews today with the goal, retention and the card breakdown', () => {
    render(<StatsView {...props()} />)
    const tiles = screen.getAllByRole('listitem').slice(0, 4)
    expect(tiles[0]).toHaveTextContent('Streak12Best: 21')
    expect(tiles[1]).toHaveTextContent('Reviews today24Goal: 30')
    expect(tiles[2]).toHaveTextContent('Retention · 30 days87%312 reviews')
    expect(tiles[3]).toHaveTextContent('540')
    expect(tiles[3]).toHaveTextContent('120 new · 38 learning')
    expect(tiles[3]).toHaveTextContent('210 young · 172 mature')
  })

  it('retention is a dash with "Needs 10 reviews" when the rate is null', () => {
    render(
      <StatsView
        {...props({
          overview: {
            status: 'ready',
            data: { ...OVERVIEW, retention: { rate: null, sample: 6 } },
          },
        })}
      />,
    )
    const tile = screen.getAllByRole('listitem')[2]!
    expect(tile).toHaveTextContent('—')
    expect(tile).toHaveTextContent('Needs 10 reviews')
  })

  it('formats big numbers like 12,345 and pt-BR 12.345', () => {
    const { unmount } = render(
      <StatsView {...props({ overview: { status: 'ready', data: OVERVIEW_MANY } })} />,
    )
    expect(screen.getByText('12,345')).toBeInTheDocument()
    expect(screen.getByText('1,234', { selector: 'div' })).toBeInTheDocument()
    unmount()
    setLanguage('pt-BR')
    render(<StatsView {...props({ overview: { status: 'ready', data: OVERVIEW_MANY } })} />)
    expect(screen.getByText('12.345')).toBeInTheDocument()
    expect(screen.getByText('Estatísticas')).toBeInTheDocument()
  })

  it('first load: a skeleton per tile and per section', () => {
    const loading = { status: 'loading' } as const
    const { container } = render(
      <StatsView
        {...props({ overview: loading, activity: loading, forecast: loading, hardest: loading })}
      />,
    )
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(container.querySelectorAll('[aria-busy]').length).toBeGreaterThanOrEqual(4)
    expect(screen.getByRole('heading', { name: 'Activity' })).toBeInTheDocument()
  })

  it("couldn't load the numbers: an error with Try again and the sections still render", async () => {
    const onRetry = vi.fn()
    render(<StatsView {...props({ overview: { status: 'error', onRetry } })} />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load your numbers")
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Hardest cards' })).toBeInTheDocument()
  })
})

describe('StatsView · empty first time', () => {
  const empty = props({
    overview: { status: 'ready', data: OVERVIEW_EMPTY },
    activity: { status: 'ready', data: ACTIVITY_EMPTY },
    forecast: { status: 'ready', data: FORECAST_EMPTY },
    hardest: { status: 'ready', data: [] },
  })

  it('shows zeros and dashes and the mascot piece instead of the charts', async () => {
    const { container } = render(<StatsView {...empty} />)
    const tiles = screen.getAllByRole('listitem')
    expect(tiles[0]).toHaveTextContent('Streak0Best: 0')
    expect(tiles[1]).toHaveTextContent('Reviews today0')
    expect(tiles[2]).toHaveTextContent('—')
    expect(screen.getByText('Your stats show up after your first session')).toBeInTheDocument()
    expect(container.querySelector('[data-mascot="think"]')).not.toBeNull()
    expect(screen.queryByRole('heading', { name: 'Activity' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Upcoming reviews' })).not.toBeInTheDocument()
  })

  it('Study now starts a session', async () => {
    const onStudyNow = vi.fn()
    render(<StatsView {...empty} onStudyNow={onStudyNow} />)
    await userEvent.click(screen.getByRole('button', { name: 'Study now' }))
    expect(onStudyNow).toHaveBeenCalled()
  })
})

describe('StatsView · partly failed', () => {
  it('one section errors inline with its own Try again, the others keep their data', async () => {
    const onRetry = vi.fn()
    render(<StatsView {...props({ forecast: { status: 'error', onRetry } })} />)
    const section = screen.getByRole('region', { name: 'Upcoming reviews' })
    expect(within(section).getByRole('alert')).toHaveTextContent(
      "Couldn't load your upcoming reviews",
    )
    await userEvent.click(within(section).getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()

    expect(screen.getByRole('region', { name: 'Activity' })).toBeInTheDocument()
    expect(screen.queryAllByRole('alert')).toHaveLength(1)
    expect(screen.getByText('to put up with something you cannot change')).toBeInTheDocument()
  })

  it('every section can fail at once without taking the tiles down', () => {
    const failed = { status: 'error' } as const
    render(<StatsView {...props({ activity: failed, forecast: failed, hardest: failed })} />)
    expect(screen.getAllByRole('alert')).toHaveLength(3)
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Streak')
  })
})

describe('StatsView · activity heatmap', () => {
  it('describes the 12 weeks for screen readers and hides the grid from them', () => {
    const { container } = render(<StatsView {...props()} />)
    const section = screen.getByRole('region', { name: 'Activity' })
    expect(
      within(section).getByText(/^Last 12 weeks: [\d,]+ reviews on \d+ of 84 days\./),
    ).toHaveClass('sr-only')
    expect(within(section).getByText(/Busiest day: /)).toBeInTheDocument()
    expect(container.querySelector('[data-testid="heatmap"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('draws one cell per day, shaded by level, with weekday and month labels', () => {
    const { container } = render(<StatsView {...props()} />)
    const cells = container.querySelectorAll('[data-date]')
    expect(cells).toHaveLength(84)
    const levels = new Set([...cells].map((cell) => cell.getAttribute('data-level')))
    expect(levels.has('0')).toBe(true)
    expect(levels.has('4')).toBe(true)
    const grid = container.querySelector('[data-testid="heatmap"]')!
    expect(grid).toHaveTextContent('Mon')
    expect(grid).toHaveTextContent('Wed')
    expect(grid).toHaveTextContent('Fri')
    expect(grid).toHaveTextContent('Dec')
    const darkest = container.querySelector('[data-level="4"]')!
    expect(darkest).toHaveClass('bg-accent')
    expect(container.querySelector('[data-level="0"]')).toHaveClass('bg-fill-1')
  })

  it('hovering a cell shows its exact date and count, leaving hides it', () => {
    const { container } = render(<StatsView {...props()} />)
    const cell = container.querySelector('[data-date="2026-12-06"]')!
    fireEvent.mouseEnter(cell)
    const { reviews } = ACTIVITY.at(-1)!
    expect(
      screen.getByText(
        `${formatDay('2026-12-06', 'en')}: ${reviews} ${reviews === 1 ? 'review' : 'reviews'}`,
      ),
    ).toBeInTheDocument()
    fireEvent.mouseLeave(cell)
    expect(screen.queryByText(/Dec 6:/)).not.toBeInTheDocument()
  })

  it('a day without reviews says so', () => {
    const { container } = render(
      <StatsView {...props({ activity: { status: 'ready', data: ACTIVITY_EMPTY } })} />,
    )
    fireEvent.mouseEnter(container.querySelector('[data-date="2026-12-05"]')!)
    expect(screen.getByText(/Sat, Dec 5: no reviews/)).toBeInTheDocument()
    expect(screen.getByText('No reviews in the last 12 weeks yet.')).toBeInTheDocument()
  })
})

describe('StatsView · upcoming reviews and hardest cards', () => {
  it('summarises the next 14 days in text and labels the chart', () => {
    render(<StatsView {...props()} />)
    const section = screen.getByRole('region', { name: 'Upcoming reviews' })
    const total = FORECAST.reduce((sum, day) => sum + day.due, 0)
    expect(
      within(section).getByText(new RegExp(`Next 14 days: ${total} reviews due\\.`)),
    ).toBeInTheDocument()
    expect(within(section).getByRole('img', { name: 'Reviews due per day' })).toBeInTheDocument()
  })

  it('says when nothing is due', () => {
    render(<StatsView {...props({ forecast: { status: 'ready', data: FORECAST_EMPTY } })} />)
    expect(screen.getByText('No reviews due in the next 14 days.')).toBeInTheDocument()
  })

  it('lists the hardest cards with lapses and Again rate, truncating long fronts', () => {
    render(<StatsView {...props()} />)
    const items = within(screen.getByRole('region', { name: 'Hardest cards' })).getAllByRole(
      'listitem',
    )
    expect(items).toHaveLength(5)
    expect(items[0]).toHaveTextContent('7 lapses')
    expect(items[0]).toHaveTextContent('58% Again')
    expect(items[1]).toHaveTextContent('rule of thumb')
    const long = within(items[4]!).getByText(/Phrasal verbs for remote meetings/)
    expect(long).toHaveClass('truncate')
    expect(long).toHaveAttribute('title', expect.stringContaining('platform team'))
  })

  it('singular lapse and a friendly line when there are none', () => {
    const { rerender } = render(
      <StatsView
        {...props({ hardest: { status: 'ready', data: [{ ...HARDEST[0]!, lapses: 1 }] } })}
      />,
    )
    expect(screen.getByText('1 lapse')).toBeInTheDocument()
    rerender(<StatsView {...props({ hardest: { status: 'ready', data: [] } })} />)
    expect(screen.getByText('No misses yet. Keep it up!')).toBeInTheDocument()
  })
})
