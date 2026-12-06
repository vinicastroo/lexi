import type { ReactNode } from 'react'
import type { NavKey } from '@/components/domain'

/**
 * How a board is framed (1280 × 800 unless `bare`):
 *  app: sidebar with the screen's nav item selected · full: no sidebar (Study)
 *  dialog: a dimmed page with the dialog on top · bare: component guides, natural height
 */
export type BoardLayout = 'app' | 'full' | 'dialog' | 'bare'

export interface Board {
  /** URL slug, e.g. `1.1-today-default` or `guide-button`. Unique. */
  id: string
  /** Named `<n> · <Screen> · <state>` for screens, e.g. `1.1 · Today · default`. */
  title: string
  /** Group in the index, e.g. `1.1 · Today` or `Component guides`. */
  section: string
  layout: BoardLayout
  /** For `app` layout: the selected nav item. */
  nav?: NavKey
  render: () => ReactNode
}

export interface BoardsModule {
  boards: Board[]
}

export interface BoardSummary {
  id: string
  title: string
}

declare global {
  interface Window {
    /** For the screenshot script: every board id and title. */
    __LEXI_BOARDS__?: BoardSummary[]
  }
}
