import type { ActivityDay, ForecastDay, HardCard, StatsOverview } from '@/lib/api-types'

/** The last study day of the fixtures. */
export const TODAY = '2026-12-06'

function addDays(isoDate: string, delta: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

/** A deterministic, uneven history: busy stretches, quiet days, a few gaps. */
export function makeActivity(days: number, scale = 1): ActivityDay[] {
  return Array.from({ length: days }, (_, index) => {
    const age = days - 1 - index
    const wave = Math.sin(index * 1.7) + Math.cos(index * 0.45)
    const gap = index % 11 === 4 || index % 17 === 9
    const reviews = gap ? 0 : Math.max(0, Math.round((22 + wave * 18) * scale))
    return { date: addDays(TODAY, -age), reviews }
  })
}

export const ACTIVITY: ActivityDay[] = makeActivity(84)
export const ACTIVITY_TWO_YEARS: ActivityDay[] = makeActivity(730, 4)
export const ACTIVITY_ONE_DAY: ActivityDay[] = [
  ...makeActivity(83).map((day) => ({ ...day, reviews: 0 })),
  { date: TODAY, reviews: 12 },
]
export const ACTIVITY_EMPTY: ActivityDay[] = makeActivity(84).map((day) => ({ ...day, reviews: 0 }))

export function makeForecast(values: number[]): ForecastDay[] {
  return values.map((due, index) => ({ date: addDays(TODAY, index), due }))
}

export const FORECAST = makeForecast([34, 21, 18, 27, 9, 0, 14, 31, 12, 16, 8, 22, 5, 19])
export const FORECAST_BIG = makeForecast([
  12345, 2100, 840, 0, 31, 9, 1234, 0, 5, 77, 3, 560, 4000, 12,
])
export const FORECAST_SHORT = makeForecast([6, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
export const FORECAST_EMPTY = makeForecast(Array.from({ length: 14 }, () => 0))

export const HARDEST: HardCard[] = [
  {
    id: 1,
    deck_id: 3,
    front: 'to put up with something you cannot change',
    back: 'tolerar, aguentar algo que não dá pra mudar',
    lapses: 7,
    again_rate: 0.58,
  },
  { id: 2, deck_id: 3, front: 'rule of thumb', back: 'regra prática', lapses: 5, again_rate: 0.42 },
  {
    id: 3,
    deck_id: 8,
    front: 'bring up',
    back: 'mencionar; criar (uma criança)',
    lapses: 4,
    again_rate: 0.33,
  },
  { id: 4, deck_id: 2, front: 'although', back: 'embora; apesar de', lapses: 3, again_rate: 0.27 },
  {
    id: 5,
    deck_id: 8,
    front:
      'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager and the rest of the platform team',
    back: 'verbos frasais para reuniões remotas, stand-ups assíncronos e conversas individuais com a gestão',
    lapses: 2,
    again_rate: 0.2,
  },
]

export const OVERVIEW: StatsOverview = {
  streak: { current: 12, best: 21, studied_today: true, at_risk: false },
  today: { reviews: 24, new_learned: 6, again: 3, time_ms: 402_000, goal: 30, goal_met: false },
  retention: { rate: 0.87, sample: 312 },
  cards: { total: 540, new: 120, learning: 38, young: 210, mature: 172 },
}

export const OVERVIEW_MANY: StatsOverview = {
  streak: { current: 365, best: 412, studied_today: true, at_risk: false },
  today: {
    reviews: 1234,
    new_learned: 60,
    again: 80,
    time_ms: 7_200_000,
    goal: 500,
    goal_met: true,
  },
  retention: { rate: 0.915, sample: 12345 },
  cards: { total: 12345, new: 1234, learning: 345, young: 4321, mature: 6445 },
}

export const OVERVIEW_FEW: StatsOverview = {
  streak: { current: 1, best: 1, studied_today: true, at_risk: false },
  today: { reviews: 12, new_learned: 12, again: 2, time_ms: 180_000, goal: 30, goal_met: false },
  retention: { rate: null, sample: 4 },
  cards: { total: 40, new: 28, learning: 12, young: 0, mature: 0 },
}

export const OVERVIEW_EMPTY: StatsOverview = {
  streak: { current: 0, best: 0, studied_today: false, at_risk: false },
  today: { reviews: 0, new_learned: 0, again: 0, time_ms: 0, goal: 30, goal_met: false },
  retention: { rate: null, sample: 0 },
  cards: { total: 15, new: 15, learning: 0, young: 0, mature: 0 },
}
