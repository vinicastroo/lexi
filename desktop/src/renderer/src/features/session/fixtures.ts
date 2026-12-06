import type { SessionSummary, StatsOverview } from '@/lib/api-types'
import { NOW } from '../study/fixtures'

export { NOW }

export const SUMMARY: SessionSummary = {
  reviews: 24,
  again: 3,
  accuracy: 21 / 24,
  new_learned: 8,
  time_ms: 6 * 60_000 + 42_000,
}

export const SUMMARY_FLAWLESS: SessionSummary = {
  reviews: 18,
  again: 0,
  accuracy: 1,
  new_learned: 4,
  time_ms: 4 * 60_000 + 5_000,
}

export const SUMMARY_TOUGH: SessionSummary = {
  reviews: 15,
  again: 7,
  accuracy: 8 / 15,
  new_learned: 12,
  time_ms: 9 * 60_000 + 30_000,
}

export const SUMMARY_HUGE: SessionSummary = {
  reviews: 1234,
  again: 120,
  accuracy: 1114 / 1234,
  new_learned: 310,
  time_ms: 3 * 3_600_000 + 12 * 60_000,
}

export const OVERVIEW: StatsOverview = {
  streak: { current: 6, best: 21, studied_today: true, at_risk: false },
  today: { reviews: 24, new_learned: 8, again: 3, time_ms: 402_000, goal: 30, goal_met: false },
  retention: { rate: 0.87, sample: 312 },
  cards: { total: 540, new: 120, learning: 38, young: 210, mature: 172 },
}

/** The session took today past the goal for the first time. */
export const OVERVIEW_GOAL: StatsOverview = {
  ...OVERVIEW,
  today: { ...OVERVIEW.today, reviews: 32, goal_met: true },
}

/** The streak was already extended by an earlier session today. */
export const OVERVIEW_EARLIER: StatsOverview = {
  ...OVERVIEW,
  today: { ...OVERVIEW.today, reviews: 70, goal_met: true },
}

export const NEXT_IN_3H = {
  dueAt: new Date(NOW.getTime() + 3 * 3_600_000).toISOString(),
  remaining: 0,
}
