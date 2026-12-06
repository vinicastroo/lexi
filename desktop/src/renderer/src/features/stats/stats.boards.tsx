import type { Board } from '@/boards/types'
import {
  ACTIVITY,
  ACTIVITY_EMPTY,
  ACTIVITY_ONE_DAY,
  ACTIVITY_TWO_YEARS,
  FORECAST,
  FORECAST_BIG,
  FORECAST_EMPTY,
  FORECAST_SHORT,
  HARDEST,
  OVERVIEW,
  OVERVIEW_EMPTY,
  OVERVIEW_FEW,
  OVERVIEW_MANY,
} from './fixtures'
import { StatsView, type StatsViewProps } from './StatsView'

const noop = () => undefined

const BASE: StatsViewProps = {
  overview: { status: 'ready', data: OVERVIEW },
  activity: { status: 'ready', data: ACTIVITY },
  forecast: { status: 'ready', data: FORECAST },
  hardest: { status: 'ready', data: HARDEST },
  onStudyNow: noop,
}

const loading = { status: 'loading' } as const
const failed = { status: 'error', onRetry: noop } as const

function board(id: string, state: string, props: Partial<StatsViewProps>): Board {
  return {
    id: `4.1-stats-${id}`,
    title: `4.1 · Stats · ${state}`,
    section: '4.1 · Stats',
    layout: 'app',
    nav: 'stats',
    render: () => <StatsView {...BASE} {...props} />,
  }
}

export const boards: Board[] = [
  board('default', 'default', {}),
  board('empty', 'empty first time', {
    overview: { status: 'ready', data: OVERVIEW_EMPTY },
    activity: { status: 'ready', data: ACTIVITY_EMPTY },
    forecast: { status: 'ready', data: FORECAST_EMPTY },
    hardest: { status: 'ready', data: [] },
  }),
  board('one-day', 'one day of data', {
    overview: { status: 'ready', data: OVERVIEW_FEW },
    activity: { status: 'ready', data: ACTIVITY_ONE_DAY },
    forecast: { status: 'ready', data: FORECAST_SHORT },
    hardest: { status: 'ready', data: HARDEST.slice(0, 1) },
  }),
  board('many', 'many', {
    overview: { status: 'ready', data: OVERVIEW_MANY },
    activity: { status: 'ready', data: ACTIVITY_TWO_YEARS },
    forecast: { status: 'ready', data: FORECAST_BIG },
  }),
  board('not-enough-data', 'not enough data', {
    overview: { status: 'ready', data: { ...OVERVIEW, retention: { rate: null, sample: 6 } } },
  }),
  board('very-long-text', 'very long text', {}),
  board('first-load', 'first load', {
    overview: loading,
    activity: loading,
    forecast: loading,
    hardest: loading,
  }),
  board('partly-failed', 'partly failed', { forecast: failed, hardest: failed }),
]
