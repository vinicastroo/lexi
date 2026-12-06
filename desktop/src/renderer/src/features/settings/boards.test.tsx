import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BoardFrame } from '@/boards/BoardFrame'
import { boards } from './settings.boards'

describe('5.1 boards', () => {
  it('has one board per state, titled "5.1 · Settings · <state>"', () => {
    const titles = boards.map((board) => board.title)
    for (const state of [
      'default',
      'auto save',
      'invalid number',
      'appearance',
      'data',
      'reset progress',
      'first load',
      "couldn't load",
    ]) {
      expect(titles).toContain(`5.1 · Settings · ${state}`)
    }
    expect(new Set(boards.map((board) => board.id)).size).toBe(boards.length)
    for (const board of boards) expect(board.id).toMatch(/^5\.1-settings-/)
  })

  it.each(boards.map((board) => [board.id, board] as const))('renders %s', (_id, board) => {
    const { container } = render(
      <MemoryRouter>
        <BoardFrame board={board} />
      </MemoryRouter>,
    )
    expect(container.firstElementChild).toBeInTheDocument()
  })
})
