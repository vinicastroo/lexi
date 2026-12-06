import { describe, expect, it } from 'vitest'
import { ACTIVITY, ACTIVITY_EMPTY, ACTIVITY_ONE_DAY, ACTIVITY_TWO_YEARS, TODAY } from './fixtures'
import {
  buildHeatmap,
  compactNumber,
  formatDay,
  heatLevel,
  HEATMAP_DAYS,
  isEmptyStats,
  monthName,
  weekdayName,
} from './heatmap'
import { OVERVIEW, OVERVIEW_EMPTY, OVERVIEW_FEW } from './fixtures'

describe('heatLevel', () => {
  it('0 for no reviews, then quartiles of the busiest day', () => {
    expect(heatLevel(0, 40)).toBe(0)
    expect(heatLevel(1, 40)).toBe(1)
    expect(heatLevel(10, 40)).toBe(1)
    expect(heatLevel(11, 40)).toBe(2)
    expect(heatLevel(20, 40)).toBe(2)
    expect(heatLevel(21, 40)).toBe(3)
    expect(heatLevel(30, 40)).toBe(3)
    expect(heatLevel(31, 40)).toBe(4)
    expect(heatLevel(40, 40)).toBe(4)
  })

  it('stays inside 0 to 4 for odd input', () => {
    expect(heatLevel(5, 0)).toBe(0)
    expect(heatLevel(-3, 10)).toBe(0)
    expect(heatLevel(99, 10)).toBe(4)
  })
})

describe('buildHeatmap', () => {
  it('lays 84 days in Sunday-first weeks with padding where the first week starts late', () => {
    const map = buildHeatmap(ACTIVITY)
    expect(map.span).toBe(84)
    // TODAY is a Sunday-based offset: the grid has 12 or 13 columns of 7 rows each.
    expect(map.columns.length).toBeGreaterThanOrEqual(12)
    expect(map.columns.length).toBeLessThanOrEqual(13)
    expect(map.columns.every((column) => column.length === 7)).toBe(true)
    const cells = map.columns.flat().filter((cell) => cell !== null)
    expect(cells).toHaveLength(84)
    // The first column starts on the weekday of the first date.
    const first = new Date(`${ACTIVITY[0]!.date}T00:00:00Z`).getUTCDay()
    expect(map.columns[0]!.findIndex((cell) => cell !== null)).toBe(first)
    // The last cell is today.
    const last = map.columns
      .at(-1)!
      .filter((cell) => cell !== null)
      .at(-1)
    expect(last?.date).toBe(TODAY)
  })

  it('puts every date on the right weekday row', () => {
    const map = buildHeatmap(ACTIVITY)
    map.columns.forEach((column) =>
      column.forEach((cell, row) => {
        if (cell) expect(new Date(`${cell.date}T00:00:00Z`).getUTCDay()).toBe(row)
      }),
    )
  })

  it('counts the total, the active days and the busiest day', () => {
    const map = buildHeatmap([
      { date: '2026-12-01', reviews: 5 },
      { date: '2026-12-02', reviews: 0 },
      { date: '2026-12-03', reviews: 20 },
      { date: '2026-12-04', reviews: 10 },
    ])
    expect(map).toMatchObject({ total: 35, activeDays: 3, span: 4, max: 20 })
    expect(map.best).toMatchObject({ date: '2026-12-03', reviews: 20, level: 4 })
    const levels = map.columns
      .flat()
      .filter(Boolean)
      .map((cell) => cell!.level)
    expect(levels).toEqual([1, 0, 4, 2])
  })

  it('keeps only the last 84 days of a long history', () => {
    const map = buildHeatmap(ACTIVITY_TWO_YEARS)
    expect(map.span).toBe(HEATMAP_DAYS)
    expect(map.columns.flat().filter(Boolean)).toHaveLength(HEATMAP_DAYS)
    expect(map.columns.flat().filter(Boolean).at(-1)?.date).toBe(TODAY)
  })

  it('has no best day and level 0 everywhere when nothing was reviewed', () => {
    const map = buildHeatmap(ACTIVITY_EMPTY)
    expect(map).toMatchObject({ total: 0, activeDays: 0, best: null, max: 0 })
    expect(map.columns.flat().every((cell) => cell === null || cell.level === 0)).toBe(true)
  })

  it('one day of data is one filled cell', () => {
    const map = buildHeatmap(ACTIVITY_ONE_DAY)
    const filled = map.columns.flat().filter((cell) => cell && cell.reviews > 0)
    expect(filled).toHaveLength(1)
    expect(filled[0]).toMatchObject({ date: TODAY, level: 4 })
  })

  it('handles no data at all', () => {
    expect(buildHeatmap([])).toMatchObject({
      columns: [],
      months: [],
      total: 0,
      span: 0,
      best: null,
    })
  })

  it('labels each month once, where it starts, without crowding', () => {
    const map = buildHeatmap(ACTIVITY)
    const months = map.months.map((entry) => entry.month)
    expect(new Set(months).size).toBe(months.length)
    for (let i = 1; i < map.months.length; i += 1) {
      expect(map.months[i]!.column - map.months[i - 1]!.column).toBeGreaterThanOrEqual(3)
    }
    expect(months.at(-1)).toBe(11) // December
  })
})

describe('isEmptyStats', () => {
  it('is empty before the first review ever', () => {
    expect(isEmptyStats(OVERVIEW_EMPTY)).toBe(true)
  })

  it('is not empty once there was any review, today or before', () => {
    expect(isEmptyStats(OVERVIEW)).toBe(false)
    expect(isEmptyStats(OVERVIEW_FEW)).toBe(false)
    expect(
      isEmptyStats({
        streak: { current: 0, best: 4, studied_today: false, at_risk: false },
        today: { ...OVERVIEW_EMPTY.today },
      }),
    ).toBe(false)
  })
})

describe('labels', () => {
  it('writes the exact study day without timezone drift', () => {
    expect(formatDay('2026-12-08', 'en')).toBe('Tue, Dec 8')
    expect(formatDay('2026-01-01', 'en')).toBe('Thu, Jan 1')
    expect(formatDay('2026-12-08', 'pt-BR')).toMatch(/^ter\.?,? 8 de dez/)
  })

  it('names months and weekdays in both languages', () => {
    expect(monthName(11, 'en')).toBe('Dec')
    expect(monthName(11, 'pt-BR')).toBe('dez')
    expect(weekdayName(1, 'en')).toBe('Mon')
    expect(weekdayName(0, 'pt-BR')).toBe('dom')
  })

  it('shortens big numbers for bar labels', () => {
    expect(compactNumber(840, 'en')).toBe('840')
    expect(compactNumber(12345, 'en')).toBe('12.3K')
    expect(compactNumber(1234, 'en')).toBe('1.2K')
  })
})
