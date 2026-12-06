import type { ForecastDay, StatsOverview } from '@/lib/api-types'
import { buildPlan } from './plan'
import { DECKS_DEFAULT } from '../decks/fixtures'
import { libraryFixture } from '../library/fixtures'
import type { DeckOut } from '@/lib/api-types'
import type { TodayViewProps } from './TodayView'

export function overviewFixture(
  overrides: {
    reviews?: number
    goal?: number
    streak?: Partial<StatsOverview['streak']>
    newLearned?: number
  } = {},
): StatsOverview {
  const { reviews = 12, goal = 30, streak, newLearned = 3 } = overrides
  return {
    streak: { current: 12, best: 21, studied_today: true, at_risk: false, ...streak },
    today: {
      reviews,
      new_learned: newLearned,
      again: 2,
      time_ms: 540_000,
      goal,
      goal_met: reviews >= goal,
    },
    retention: { rate: 0.88, sample: 240 },
    cards: { total: 1400, new: 120, learning: 14, young: 600, mature: 666 },
  }
}

export const FORECAST_TOMORROW: ForecastDay[] = [
  { date: '2026-12-06', due: 34 },
  { date: '2026-12-07', due: 21 },
]

const NOW = new Date('2026-12-06T12:00:00Z')

export function noop(): void {}

/** Props of the ready Today with `decks`; each board overrides what it shows. */
export function todayProps(
  decks: DeckOut[] = DECKS_DEFAULT,
  overrides: Partial<TodayViewProps> = {},
  newPerDay = 15,
): TodayViewProps {
  const overview = overrides.overview ?? overviewFixture()
  return {
    status: 'ready',
    hour: 9,
    overview,
    decks,
    plan: buildPlan(decks, overview, newPerDay),
    tomorrow: 21,
    now: NOW,
    welcome: {
      level: 'intermediate',
      onLevelChange: noop,
      starters: libraryFixture().filter((deck) => deck.level === 'intermediate'),
      startersStatus: 'ready',
      onAdd: noop,
      onBrowseLibrary: noop,
      onCreateDeck: noop,
      onGenerate: noop,
    },
    onStudyNow: noop,
    onAddCards: noop,
    onOpenDeck: noop,
    onSeeAllDecks: noop,
    ...overrides,
  }
}
