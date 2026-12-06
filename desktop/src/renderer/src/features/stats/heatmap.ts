import type { ActivityDay, StatsOverview } from '@/lib/api-types'
import type { Lang } from '@/lib/format'

/** How many days the heatmap covers: 12 weeks. */
export const HEATMAP_DAYS = 84

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface HeatCell {
  /** Study day, `YYYY-MM-DD`. */
  date: string
  reviews: number
  level: HeatLevel
}

export interface Heatmap {
  /** `columns[week][weekday]`, weekday 0 = Sunday. `null` pads the first and last week. */
  columns: (HeatCell | null)[][]
  /** Where each month starts (the column of its first day) with the 0-based month. */
  months: { column: number; month: number }[]
  total: number
  activeDays: number
  span: number
  max: number
  /** The busiest day, if any review happened. */
  best: HeatCell | null
}

/** 0 for no reviews; 1 to 4 by share of the busiest day (quartiles of the maximum). */
export function heatLevel(reviews: number, max: number): HeatLevel {
  if (reviews <= 0 || max <= 0) return 0
  const level = Math.ceil((reviews / max) * 4)
  return Math.min(4, Math.max(1, level)) as HeatLevel
}

function weekdayOf(isoDate: string): number {
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

function monthOf(isoDate: string): number {
  return Number(isoDate.slice(5, 7)) - 1
}

/** Lays the last 12 weeks out in Sunday-first weeks, like a contribution graph. */
export function buildHeatmap(days: readonly ActivityDay[], limit = HEATMAP_DAYS): Heatmap {
  const recent = days.slice(-limit)
  const max = recent.reduce((top, day) => Math.max(top, day.reviews), 0)
  const first = recent[0]
  const offset = first ? weekdayOf(first.date) : 0
  const columns: (HeatCell | null)[][] = []
  let best: HeatCell | null = null
  let total = 0
  let activeDays = 0

  recent.forEach((day, index) => {
    const position = offset + index
    const column = Math.floor(position / 7)
    const row = position % 7
    const cell: HeatCell = {
      date: day.date,
      reviews: day.reviews,
      level: heatLevel(day.reviews, max),
    }
    columns[column] ??= Array.from({ length: 7 }, () => null)
    columns[column][row] = cell
    total += day.reviews
    if (day.reviews > 0) activeDays += 1
    if (day.reviews > 0 && (!best || day.reviews > best.reviews)) best = cell
  })

  const months: Heatmap['months'] = []
  columns.forEach((column, index) => {
    const firstCell = column.find((cell) => cell !== null)
    if (!firstCell) return
    const month = monthOf(firstCell.date)
    if (months.at(-1)?.month !== month) months.push({ column: index, month })
  })
  // Two labels closer than three columns would overlap: keep the later one.
  const spaced = months.filter((entry, i) => {
    const following = months[i + 1]
    return !following || following.column - entry.column >= 3
  })

  return { columns, months: spaced, total, activeDays, span: recent.length, max, best }
}

/** No review has ever happened: the streak's best is 0 and nothing was answered today. */
export function isEmptyStats(overview: Pick<StatsOverview, 'streak' | 'today'>): boolean {
  return overview.streak.best === 0 && overview.today.reviews === 0
}

/** "Tue, Dec 8" · "ter., 8 de dez.": the exact study day, read in UTC so no timezone shifts it. */
export function formatDay(isoDate: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`))
}

export function monthName(month: number, lang: Lang): string {
  return new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, month, 1)))
    .replace(/\.$/, '')
}

/** Short weekday of a 0 (Sunday) to 6 index. */
export function weekdayName(weekday: number, lang: Lang): string {
  return new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 7 + weekday)))
    .replace(/\.$/, '')
}

/** 12,345 -> "12.3K" so a label always fits above a bar. */
export function compactNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  )
}

/** Level 0 is the empty track; 1 to 4 are the accent at rising opacity (full class names so Tailwind generates them). */
export const LEVEL_CLASS: Record<HeatLevel, string> = {
  0: 'bg-fill-1',
  1: 'bg-accent/25',
  2: 'bg-accent/50',
  3: 'bg-accent/75',
  4: 'bg-accent',
}
