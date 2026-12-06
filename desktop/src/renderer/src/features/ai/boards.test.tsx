import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BoardFrame } from '@/boards/BoardFrame'
import { boards } from './ai.boards'

describe('2.4 boards', () => {
  it('has one board per state of the dialog, titled "2.4 · Generate with AI · <state>"', () => {
    const titles = boards.map((board) => board.title)
    for (const state of [
      'default',
      'no API key',
      'very long input',
      'result preview',
      'fewer than asked',
      'duplicates',
      'generating',
      'slow',
      'key rejected',
      'busy or rate limited',
      'offline',
      'unreadable answer',
    ]) {
      expect(titles).toContain(`2.4 · Generate with AI · ${state}`)
    }
    expect(new Set(boards.map((board) => board.id)).size).toBe(boards.length)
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
