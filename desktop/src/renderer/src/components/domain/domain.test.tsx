import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'
import { CountsBar } from './CountsBar'
import { CoverArt, CoverTile } from './CoverArt'
import { DeckTile, DeckTileSkeleton } from './DeckTile'
import { LevelMeter } from './LevelMeter'
import { Mascot } from './Mascot'
import { PageHeader } from './PageHeader'
import { RatingButton } from './RatingButton'
import { StatTile } from './StatTile'
import { StreakChip } from './StreakChip'
import { setLanguage } from '@/i18n'

describe('Mascot, CoverArt, CoverTile', () => {
  it('Mascot is decorative and names its expression in a data attribute', () => {
    const { container } = render(<Mascot expression="happy" size={64} />)
    const node = container.firstElementChild!
    expect(node).toHaveAttribute('aria-hidden', 'true')
    expect(node).toHaveAttribute('data-mascot', 'happy')
    expect(node).toHaveStyle({ width: '64px', height: '64px' })
  })

  it('Mascot shows a neutral placeholder for a missing illustration', () => {
    const { container } = render(<Mascot expression={'nope' as never} />)
    expect(container.firstElementChild).toHaveAttribute('data-missing')
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })

  it('Mascot ink tone sets the body colour variable', () => {
    const { container } = render(<Mascot tone="ink" />)
    expect(
      (container.firstElementChild as HTMLElement).style.getPropertyValue('--mascot-body'),
    ).toBe('var(--color-fg)')
  })

  it('Mascot ink tone inverts the eyes and drops the old face variable', () => {
    const { container } = render(<Mascot tone="ink" />)
    const style = (container.firstElementChild as HTMLElement).style
    expect(style.getPropertyValue('--mascot-eye')).toBe('var(--color-bg)')
    expect(style.getPropertyValue('--mascot-pupil')).toBe('var(--color-fg)')
    expect(style.getPropertyValue('--mascot-face')).toBe('')
  })

  it('Mascot brand tone sets no overrides', () => {
    const { container } = render(<Mascot />)
    expect(
      (container.firstElementChild as HTMLElement).style.getPropertyValue('--mascot-eye'),
    ).toBe('')
  })

  it('CoverArt is decorative and falls back when a cover is missing', () => {
    const { container, rerender } = render(<CoverArt cover="work" size={48} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    rerender(<CoverArt cover={'nope' as never} />)
    expect(container.firstElementChild).toHaveAttribute('data-missing')
  })

  it('CoverTile sits on the deck colour ground', () => {
    const { container } = render(<CoverTile cover="food" color="tomato" size={80} />)
    expect(container.firstElementChild).toHaveClass('bg-deck-tomato-bg')
    expect(container.firstElementChild).toHaveStyle({ width: '80px' })
  })
})

describe('LevelMeter', () => {
  it('fills 1 to 3 bars and names the level', () => {
    const { container, rerender } = render(<LevelMeter level="basic" />)
    expect(screen.getByText('Basic')).toBeInTheDocument()
    expect(container.querySelector('[data-filled]')).toHaveAttribute('data-filled', '1')
    rerender(<LevelMeter level="advanced" showCefr />)
    expect(screen.getByText('Advanced · C1–C2')).toBeInTheDocument()
    expect(container.querySelector('[data-filled]')).toHaveAttribute('data-filled', '3')
  })

  it('without text it is an image with the full name', () => {
    render(<LevelMeter level="intermediate" showLabel={false} />)
    expect(screen.getByRole('img', { name: 'Intermediate · B1–B2' })).toBeInTheDocument()
  })

  it('speaks Portuguese', () => {
    setLanguage('pt-BR')
    render(<LevelMeter level="intermediate" />)
    expect(screen.getByText('Intermediário')).toBeInTheDocument()
  })
})

describe('StreakChip', () => {
  it('says the streak, plural aware, and fills the flame only when today counted', () => {
    const { container, rerender } = render(<StreakChip days={1} />)
    expect(screen.getByText('1 day streak')).toBeInTheDocument()
    expect(container.firstElementChild).not.toHaveAttribute('data-extended')
    rerender(<StreakChip days={12} studiedToday />)
    expect(screen.getByText('12 day streak')).toBeInTheDocument()
    expect(container.firstElementChild).toHaveAttribute('data-extended')
  })

  it('invites to start with zero days, in Portuguese too', () => {
    const { rerender } = render(<StreakChip days={0} />)
    expect(screen.getByText('Start a streak today')).toBeInTheDocument()
    setLanguage('pt-BR')
    rerender(<StreakChip days={5} />)
    expect(screen.getByText('Sequência de 5 dias')).toBeInTheDocument()
  })
})

describe('CountsBar and StatTile and PageHeader', () => {
  it('CountsBar lists new, learning and review with grouped numbers', () => {
    render(<CountsBar new={12} learning={3} review={1234} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('1,234')).toBeInTheDocument()
    expect(screen.getByText('Learning')).toBeInTheDocument()
  })

  it('StatTile shows label, value and hint', () => {
    render(
      <StatTile label="Retention" value="92%" hint="340 reviews" icon={<svg data-testid="i" />} />,
    )
    expect(screen.getByText('Retention')).toBeInTheDocument()
    expect(screen.getByText('92%')).toBeInTheDocument()
    expect(screen.getByText('340 reviews')).toBeInTheDocument()
  })

  it('PageHeader is the page title with actions', () => {
    render(
      <PageHeader
        title="Decks"
        description="All"
        eyebrow="Hi"
        actions={<button>New deck</button>}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Decks' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New deck' })).toBeInTheDocument()
  })
})

describe('RatingButton', () => {
  it('names the rating, interval and shortcut, and answers on click', async () => {
    const onClick = vi.fn()
    render(<RatingButton rating="good" interval="1 day" keyHint="3" onClick={onClick} />)
    const button = screen.getByRole('button', { name: /Good/ })
    expect(button).toHaveTextContent('1 day')
    expect(button).toHaveAttribute('aria-keyshortcuts', '3')
    await userEvent.setup().click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('translates the label', () => {
    setLanguage('pt-BR')
    render(<RatingButton rating="again" interval="<1 min" keyHint="1" />)
    expect(screen.getByRole('button', { name: /De novo/ })).toBeInTheDocument()
  })

  it('loading is aria-busy and ignores clicks, disabled blocks them', async () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <RatingButton rating="hard" interval="6 min" keyHint="2" loading onClick={onClick} />,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true')
    rerender(<RatingButton rating="hard" interval="6 min" keyHint="2" disabled onClick={onClick} />)
    await user.click(screen.getByRole('button'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('marks a key-pressed state', () => {
    render(<RatingButton rating="easy" interval="4 days" keyHint="4" pressed />)
    expect(screen.getByRole('button')).toHaveAttribute('data-pressed', 'true')
  })
})

describe('DeckTile', () => {
  const base = {
    name: 'Phrasal verbs for remote meetings',
    cover: 'work',
    color: 'sky',
    topic: 'work',
    level: 'intermediate',
  } as const

  it('is a button with the deck name, counts and mastery', async () => {
    const onClick = vi.fn()
    render(
      <DeckTile {...base} due={34} newCount={5} total={1234} mastery={0.4} onClick={onClick} />,
    )
    const tile = screen.getByRole('button', { name: /Phrasal verbs for remote meetings/ })
    expect(tile).toHaveTextContent('34 due')
    expect(tile).toHaveTextContent('5 new')
    expect(tile).toHaveTextContent('1,234 cards')
    expect(tile).toHaveTextContent('Work')
    expect(tile).toHaveTextContent('Intermediate')
    expect(screen.getByRole('progressbar', { name: 'Mastered' })).toHaveAttribute(
      'aria-valuenow',
      '0.4',
    )
    await userEvent.setup().click(tile)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('opens from the keyboard', async () => {
    const onClick = vi.fn()
    render(<DeckTile {...base} onClick={onClick} />)
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('reflects the selected state', () => {
    render(<DeckTile {...base} selected />)
    expect(screen.getByRole('button', { pressed: true })).toBeInTheDocument()
  })

  it('shows only cover and name for a deck without topic or level', () => {
    render(<DeckTile name="Mine" cover="books" color="grape" />)
    expect(screen.getByRole('button')).not.toHaveTextContent('Basic')
    expect(screen.queryByText('Work')).not.toBeInTheDocument()
  })

  it('shows an empty deck as such, without chips or mastery', () => {
    render(<DeckTile name="Empty one" cover="music" color="rose" total={0} due={3} />)
    expect(screen.getByText('Empty · add cards')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('3 due')).not.toBeInTheDocument()
  })

  it('skeleton is hidden from assistive tech', () => {
    const { container } = render(<DeckTileSkeleton />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('AppShell', () => {
  const renderShell = (props: Parameters<typeof AppShell>[0] = {}) =>
    render(
      <MemoryRouter>
        <AppShell {...props}>
          <h1>Content</h1>
        </AppShell>
      </MemoryRouter>,
    )

  it('has the logo, the five nav links in order and the content', () => {
    renderShell({ version: '0.1.0' })
    expect(screen.getByText('Lexi')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(Array.from(nav.querySelectorAll('a')).map((a) => a.textContent)).toEqual([
      'Today',
      'Decks',
      'Library',
      'Stats',
      'Settings',
    ])
    expect(screen.getByRole('main')).toHaveTextContent('Content')
    expect(screen.getByText('Version 0.1.0')).toBeInTheDocument()
  })

  it('marks the active item with aria-current and only that one', () => {
    renderShell({ active: 'library' })
    expect(screen.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Decks' })).not.toHaveAttribute('aria-current')
  })

  it('links to the routes', () => {
    renderShell()
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('shows the streak at the bottom when there is one', () => {
    const { rerender } = renderShell({ streak: { days: 6, studiedToday: true } })
    expect(screen.getByText('6 day streak')).toBeInTheDocument()
    rerender(
      <MemoryRouter>
        <AppShell streak={null} />
      </MemoryRouter>,
    )
    expect(screen.queryByText(/streak/)).not.toBeInTheDocument()
  })

  it('offers a skip link to the content', () => {
    renderShell()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
  })

  it('translates the navigation', () => {
    setLanguage('pt-BR')
    renderShell()
    expect(screen.getByRole('link', { name: 'Hoje' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajustes' })).toBeInTheDocument()
  })
})
