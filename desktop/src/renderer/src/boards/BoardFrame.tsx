import { AppShell } from '@/components/domain'
import type { Board } from './types'

const SIZE = { width: 1280, height: 800 } as const

/** Draws a board at 1280 × 800 (or its natural height for guides) in the frame its layout asks for. */
export function BoardFrame({ board }: { board: Board }) {
  const content = board.render()
  switch (board.layout) {
    case 'app':
      return (
        <div style={SIZE} className="overflow-hidden bg-bg" data-board-layout="app">
          <AppShell active={board.nav} streak={{ days: 12, studiedToday: true }} version="0.1.0">
            {content}
          </AppShell>
        </div>
      )
    case 'full':
      return (
        <div style={SIZE} className="relative overflow-hidden bg-bg" data-board-layout="full">
          {content}
        </div>
      )
    case 'dialog':
      return (
        <div style={SIZE} className="relative overflow-hidden bg-bg" data-board-layout="dialog">
          <div aria-hidden className="absolute inset-0 bg-overlay" />
          <div className="absolute inset-0 grid place-items-center p-8">{content}</div>
        </div>
      )
    case 'bare':
      return (
        <div className="min-h-screen w-[1280px] bg-bg p-10" data-board-layout="bare">
          {content}
        </div>
      )
  }
}
