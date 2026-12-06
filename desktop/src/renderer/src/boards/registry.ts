import type { Board, BoardsModule, BoardSummary } from './types'

export const GUIDES_SECTION = 'Component guides'

/** Flattens the `boards` exports of every `*.boards.tsx` module, rejecting duplicate ids. */
export function collectBoards(modules: Record<string, Partial<BoardsModule>>): Board[] {
  const seen = new Map<string, string>()
  const all: Board[] = []
  for (const [path, mod] of Object.entries(modules)) {
    for (const board of mod.boards ?? []) {
      const previous = seen.get(board.id)
      if (previous) throw new Error(`Duplicate board id "${board.id}" in ${path} and ${previous}`)
      seen.set(board.id, path)
      all.push(board)
    }
  }
  return all.sort(compareBoards)
}

/** `0 · App`, `1.1 · Today`, `2.5 · Library` sort by number; guides come last. */
function compareBoards(a: Board, b: Board): number {
  const guideA = a.section === GUIDES_SECTION
  const guideB = b.section === GUIDES_SECTION
  if (guideA !== guideB) return guideA ? 1 : -1
  const bySection = a.section.localeCompare(b.section, 'en', { numeric: true })
  return bySection || a.title.localeCompare(b.title, 'en', { numeric: true })
}

export interface BoardGroup {
  section: string
  boards: Board[]
}

export function groupBoards(boards: readonly Board[]): BoardGroup[] {
  const groups = new Map<string, Board[]>()
  for (const board of boards)
    groups.set(board.section, [...(groups.get(board.section) ?? []), board])
  return [...groups].map(([section, list]) => ({ section, boards: list }))
}

const modules = import.meta.glob<BoardsModule>('../**/*.boards.tsx', { eager: true })

export const boards: Board[] = collectBoards(modules)

export function getBoard(
  id: string | undefined,
  list: readonly Board[] = boards,
): Board | undefined {
  return list.find((board) => board.id === id)
}

export function boardSummaries(list: readonly Board[] = boards): BoardSummary[] {
  return list.map(({ id, title }) => ({ id, title }))
}

/** Exposes `window.__LEXI_BOARDS__` for the screenshot script. */
export function installBoardsGlobal(
  target: Window = window,
  list: readonly Board[] = boards,
): void {
  target.__LEXI_BOARDS__ = boardSummaries(list)
}
