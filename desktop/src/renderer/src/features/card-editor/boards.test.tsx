import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BoardFrame } from '@/boards/BoardFrame'
import { boards } from './card-editor.boards'

describe('2.3 boards', () => {
  it('has one board per state of the editor, titled "2.3 · Card editor · <state>"', () => {
    const titles = boards.map((board) => board.title)
    for (const state of [
      'new',
      'edit',
      'very long text',
      'duplicate front',
      'look up loading',
      'look up result',
      'look up no entry',
      'look up offline',
      'look up failed',
      'saving',
      "couldn't save",
      'validation',
      'discard changes',
    ]) {
      expect(titles).toContain(`2.3 · Card editor · ${state}`)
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
