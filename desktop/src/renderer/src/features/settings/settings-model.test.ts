import { describe, expect, it } from 'vitest'
import { fromPercent, keyPlaceholder, keyTestFrom, parseWhole, toPercent } from './settings-model'

describe('parseWhole', () => {
  const range = { min: 1, max: 500 }
  it('accepts whole numbers in range', () => {
    expect(parseWhole('1', range)).toBe(1)
    expect(parseWhole(' 500 ', range)).toBe(500)
  })
  it.each(['', '0', '501', '1.5', 'a', '-3', '1e2'])('rejects %j', (text) =>
    expect(parseWhole(text, range)).toBeNull(),
  )
  it('allows a zero minimum', () => expect(parseWhole('0', { min: 0, max: 200 })).toBe(0))
})

describe('retention percent', () => {
  it('converts both ways without float noise', () => {
    expect(toPercent(0.9)).toBe(90)
    expect(toPercent(0.97)).toBe(97)
    expect(fromPercent(93)).toBe(0.93)
    expect(fromPercent(toPercent(0.87))).toBe(0.87)
  })
})

describe('keyTestFrom', () => {
  it.each([
    [{ ok: true, code: 'ok', message: '' }, 'works'],
    [{ ok: false, code: 'invalid_api_key', message: '' }, 'rejected'],
    [{ ok: false, code: 'offline', message: '' }, 'offline'],
    [{ ok: false, code: 'no_api_key', message: '' }, 'noKey'],
    [{ ok: false, code: 'billing', message: '' }, 'failed'],
    [{ ok: false, code: 'busy', message: '' }, 'failed'],
  ])('%j -> %s', (result, status) => expect(keyTestFrom(result)).toEqual({ status }))
})

describe('keyPlaceholder', () => {
  it('shows the last characters behind dots', () => {
    expect(keyPlaceholder('…1234')).toBe('••••1234')
    expect(keyPlaceholder('...a1B2')).toBe('••••a1B2')
    expect(keyPlaceholder(null)).toBe('••••')
  })
})
