import type { Board } from '@/boards/types'
import {
  NEXT_IN_3H,
  NOW,
  OVERVIEW,
  OVERVIEW_EARLIER,
  OVERVIEW_GOAL,
  SUMMARY,
  SUMMARY_FLAWLESS,
  SUMMARY_HUGE,
  SUMMARY_TOUGH,
} from './fixtures'
import { SessionView, type SessionViewProps } from './SessionView'

const noop = () => undefined

const BASE: SessionViewProps = {
  summaryStatus: 'ready',
  summary: SUMMARY,
  overview: OVERVIEW,
  next: NEXT_IN_3H,
  deckColor: 'sky',
  now: NOW,
  reducedMotion: false,
  onBackToToday: noop,
  onStudyAnother: noop,
  onRetry: noop,
}

function board(id: string, state: string, props: Partial<SessionViewProps>): Board {
  return {
    id: `3.2-session-${id}`,
    title: `3.2 · Session complete · ${state}`,
    section: '3.2 · Session complete',
    layout: 'full',
    render: () => <SessionView {...BASE} {...props} />,
  }
}

export const boards: Board[] = [
  board('default', 'default', {}),
  board('goal-reached', 'goal reached', { overview: OVERVIEW_GOAL }),
  board('flawless', 'flawless', { summary: SUMMARY_FLAWLESS }),
  board('tough', 'tough session', { summary: SUMMARY_TOUGH }),
  board('streak-earlier', 'streak already extended', { overview: OVERVIEW_EARLIER }),
  board('reduced-motion', 'reduced motion', { reducedMotion: true }),
  board('no-streak', "couldn't load the streak", { overview: null }),
  board('many', 'many', {
    summary: SUMMARY_HUGE,
    overview: OVERVIEW_EARLIER,
    deckColor: undefined,
  }),
  board('first-load', 'first load', {
    summaryStatus: 'loading',
    summary: undefined,
    overview: null,
    next: null,
  }),
  board('summary-failed', "couldn't load", { summaryStatus: 'error', summary: undefined }),
]
