import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BoardPage } from './BoardPage'
import { BoardsIndexPage } from './BoardsIndexPage'
import {
  boardSummaries,
  boards,
  collectBoards,
  getBoard,
  groupBoards,
  GUIDES_SECTION,
  installBoardsGlobal,
} from './registry'
import type { Board } from './types'

const make = (
  id: string,
  section: string,
  title = id,
  layout: Board['layout'] = 'bare',
): Board => ({
  id,
  title,
  section,
  layout,
  render: () => <p>{id}</p>,
})

describe('collectBoards', () => {
  it('flattens modules and sorts by screen number, guides last', () => {
    const list = collectBoards({
      'a.boards.tsx': {
        boards: [make('g', GUIDES_SECTION), make('x2', '2.1 · Decks', '2.1 · Decks · default')],
      },
      'b.boards.tsx': {
        boards: [make('x10', '1.10 · Late'), make('x1', '1.1 · Today'), make('zero', '0 · App')],
      },
    })
    expect(list.map((b) => b.id)).toEqual(['zero', 'x1', 'x10', 'x2', 'g'])
  })

  it('rejects duplicate ids, naming both files', () => {
    expect(() =>
      collectBoards({
        'a.boards.tsx': { boards: [make('same', 's')] },
        'b.boards.tsx': { boards: [make('same', 's')] },
      }),
    ).toThrow(/Duplicate board id "same" in b.boards.tsx and a.boards.tsx/)
  })

  it('ignores modules without boards', () => {
    expect(collectBoards({ 'a.boards.tsx': {} })).toEqual([])
  })
})

describe('groupBoards', () => {
  it('groups by section keeping order', () => {
    const groups = groupBoards([make('a', 'S1'), make('b', 'S2'), make('c', 'S1')])
    expect(groups.map((g) => [g.section, g.boards.map((b) => b.id)])).toEqual([
      ['S1', ['a', 'c']],
      ['S2', ['b']],
    ])
  })
})

describe('the real registry', () => {
  const required = [
    'guide-button',
    'guide-icon-button',
    'guide-field',
    'guide-segmented-control',
    'guide-checkbox',
    'guide-chip',
    'guide-level-meter',
    'guide-deck-tile',
    'guide-cover-tile',
    'guide-rating-button',
    'guide-progress',
    'guide-empty-state',
    'guide-error-state',
    'guide-banner',
    'guide-toast',
    'guide-dialog',
    'guide-mascot',
  ]

  it('has every component guide', () => {
    const ids = boards.map((b) => b.id)
    for (const id of required) expect(ids, id).toContain(id)
  })

  it('has unique ids and valid layouts', () => {
    expect(new Set(boards.map((b) => b.id)).size).toBe(boards.length)
    for (const board of boards) expect(['app', 'full', 'dialog', 'bare']).toContain(board.layout)
  })

  it('finds a board by id', () => {
    expect(getBoard('guide-button')?.title).toMatch(/Button/)
    expect(getBoard('nope')).toBeUndefined()
    expect(getBoard(undefined)).toBeUndefined()
  })

  it('exposes window.__LEXI_BOARDS__ for the screenshot script', () => {
    installBoardsGlobal()
    expect(window.__LEXI_BOARDS__).toEqual(boardSummaries())
    expect(window.__LEXI_BOARDS__?.length).toBe(boards.length)
  })

  it.each(boards.map((b) => [b.id, b] as const))(
    'renders board %s without crashing',
    (_id, board) => {
      const { container } = render(
        <MemoryRouter initialEntries={[`/__boards/${board.id}`]}>
          <Routes>
            <Route path="/__boards/:boardId" element={<BoardPage />} />
          </Routes>
        </MemoryRouter>,
      )
      expect(container.firstElementChild).not.toBeNull()
    },
  )
})

describe('pages', () => {
  it('the index lists boards grouped, linking to each', () => {
    render(
      <MemoryRouter initialEntries={['/__boards?theme=dark']}>
        <BoardsIndexPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: GUIDES_SECTION })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Guide · Button/ })).toHaveAttribute(
      'href',
      '/__boards/guide-button?theme=dark',
    )
    expect(window.__LEXI_BOARDS__?.length).toBeGreaterThan(10)
  })

  it('a board forces the theme and language from the query string', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/__boards/guide-chip?theme=dark&lang=pt-BR']}>
        <Routes>
          <Route path="/__boards/:boardId" element={<BoardPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.lang).toBe('pt-BR')
    unmount()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('unknown board says so with a way back', () => {
    render(
      <MemoryRouter initialEntries={['/__boards/nope']}>
        <Routes>
          <Route path="/__boards/:boardId" element={<BoardPage />} />
          <Route path="/__boards" element={<p>index</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText(/Board not found: nope/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All boards' })).toHaveAttribute('href', '/__boards')
  })
})
