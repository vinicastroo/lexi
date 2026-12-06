import { describe, expect, it } from 'vitest'
import {
  formatDuration,
  formatInterval,
  formatNumber,
  formatPercent,
  formatRelative,
  formatShortDate,
} from './format'

const now = new Date('2026-12-06T12:00:00Z')
const at = (seconds: number) => new Date(now.getTime() + seconds * 1000)

describe('formatNumber and formatPercent', () => {
  it('groups digits by language', () => {
    expect(formatNumber(1234, 'en')).toBe('1,234')
    expect(formatNumber(1234, 'pt-BR')).toBe('1.234')
  })

  it('formats ratios as percentages', () => {
    expect(formatPercent(0.9, 'en')).toBe('90%')
    expect(formatPercent(0.925, 'pt-BR', 1).replace(/\s/g, '')).toBe('92,5%')
  })
})

describe('formatInterval', () => {
  it.each([
    [20, '<1m', '<1 min'],
    [360, '6m', '6 min'],
    [3 * 3600, '3h', '3 h'],
    [86400, '1d', '1 dia'],
    [4 * 86400, '4d', '4 dias'],
    [90 * 86400, '3mo', '3 meses'],
    [30 * 86400, '1mo', '1 mês'],
    [438 * 86400, '1.2y', '1,2 anos'],
    [365 * 86400, '1y', '1 ano'],
  ])('%is -> %s / %s', (seconds, en, pt) => {
    expect(formatInterval(seconds, 'en')).toBe(en)
    expect(formatInterval(seconds, 'pt-BR')).toBe(pt)
  })

  it('treats negatives as zero', () => {
    expect(formatInterval(-5, 'en')).toBe('<1m')
  })
})

describe('formatRelative', () => {
  it('says in the future and ago in the past (en)', () => {
    expect(formatRelative(at(3 * 3600), 'en', now)).toBe('in 3h')
    expect(formatRelative(at(-3 * 3600), 'en', now)).toBe('3h ago')
    expect(formatRelative(at(10 * 60), 'en', now)).toBe('in 10m')
    expect(formatRelative(at(2 * 86400), 'en', now)).toBe('in 2d')
    expect(formatRelative(at(70 * 86400), 'en', now)).toBe('in 2mo')
    expect(formatRelative(at(800 * 86400), 'en', now)).toBe('in 2y')
  })

  it('uses Portuguese words (pt-BR)', () => {
    expect(formatRelative(at(3 * 3600), 'pt-BR', now)).toBe('em 3h')
    expect(formatRelative(at(-3 * 3600), 'pt-BR', now)).toBe('há 3h')
    expect(formatRelative(at(10 * 60), 'pt-BR', now)).toBe('em 10 min')
    expect(formatRelative(at(70 * 86400), 'pt-BR', now)).toBe('em 2 m')
    expect(formatRelative(at(800 * 86400), 'pt-BR', now)).toBe('em 2 a')
  })

  it('is "now" under a minute and accepts ISO strings', () => {
    expect(formatRelative(at(20), 'en', now)).toBe('now')
    expect(formatRelative(at(20), 'pt-BR', now)).toBe('agora')
    expect(formatRelative(at(3600).toISOString(), 'en', now)).toBe('in 1h')
  })
})

describe('formatDuration', () => {
  it('writes minutes and seconds', () => {
    expect(formatDuration(134_000, 'en')).toBe('2m 14s')
    expect(formatDuration(134_000, 'pt-BR')).toBe('2 min 14 s')
    expect(formatDuration(45_000, 'en')).toBe('45s')
    expect(formatDuration(0, 'pt-BR')).toBe('0 s')
    expect(formatDuration(3_725_000, 'en')).toBe('1h 2m 5s')
    expect(formatDuration(3_600_000, 'pt-BR')).toBe('1 h')
  })
})

describe('formatShortDate', () => {
  it('follows the language: "Dec 5" and "5 dez"', () => {
    const date = new Date('2026-12-05T12:00:00Z')
    expect(formatShortDate(date, 'en', 'UTC')).toBe('Dec 5')
    expect(formatShortDate(date, 'pt-BR', 'UTC')).toBe('5 dez')
    expect(formatShortDate('2026-12-05T12:00:00Z', 'en', 'UTC')).toBe('Dec 5')
  })
})
