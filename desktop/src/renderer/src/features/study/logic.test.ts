import { describe, expect, it } from 'vitest'
import {
  backWordSizeClass,
  bumpCounts,
  countdownParts,
  elapsedMs,
  intervalSeconds,
  isNewCard,
  parseDeckParam,
  sessionProgress,
  sessionTotal,
  wordSizeClass,
  WORD_LIMITS,
} from './logic'
import { makeIntervals } from './fixtures'

describe('word size', () => {
  it('steps down 48 → 34 → 26 px as the word gets longer', () => {
    expect(wordSizeClass('bring up')).toBe('text-word')
    expect(wordSizeClass('a'.repeat(WORD_LIMITS.large))).toBe('text-word')
    expect(wordSizeClass('a'.repeat(WORD_LIMITS.large + 1))).toBe('text-hero')
    expect(wordSizeClass('a'.repeat(WORD_LIMITS.medium))).toBe('text-hero')
    expect(wordSizeClass('a'.repeat(WORD_LIMITS.medium + 1))).toBe('text-heading')
    expect(wordSizeClass('x'.repeat(120))).toBe('text-heading')
  })

  it('ignores surrounding whitespace', () => {
    expect(wordSizeClass(`   ${'a'.repeat(24)}   `)).toBe('text-word')
  })

  it('the back word is one step smaller', () => {
    expect(backWordSizeClass('rule of thumb')).toBe('text-heading')
    expect(backWordSizeClass('x'.repeat(41))).toBe('text-title')
  })
})

describe('session numbers', () => {
  it('progress is answered over answered plus what is left', () => {
    expect(sessionProgress(0, { new: 5, learning: 0, review: 5 })).toBe(0)
    expect(sessionProgress(10, { new: 5, learning: 0, review: 5 })).toBe(0.5)
    expect(sessionProgress(3, { new: 0, learning: 0, review: 0 })).toBe(1)
    expect(sessionProgress(0, { new: 0, learning: 0, review: 0 })).toBe(0)
  })

  it('total adds the three queues', () => {
    expect(sessionTotal(2, { new: 1, learning: 2, review: 3 })).toBe(8)
  })

  it('elapsed time never goes negative', () => {
    expect(elapsedMs(1_000, 3_400)).toBe(2_400)
    expect(elapsedMs(5_000, 1_000)).toBe(0)
  })

  it('a restored card goes back into its own bucket', () => {
    const counts = { new: 1, learning: 2, review: 3 }
    expect(bumpCounts(counts, { reps: 0, state: 'learning' })).toEqual({ ...counts, new: 2 })
    expect(bumpCounts(counts, { reps: 4, state: 'review' })).toEqual({ ...counts, review: 4 })
    expect(bumpCounts(counts, { reps: 4, state: 'relearning' })).toEqual({ ...counts, learning: 3 })
  })
})

describe('cards and intervals', () => {
  it('a card is new until its first answer', () => {
    expect(isNewCard({ reps: 0 })).toBe(true)
    expect(isNewCard({ reps: 1 })).toBe(false)
  })

  it('finds the interval of a rating', () => {
    const intervals = makeIntervals([60, 600, 86_400, 345_600])
    expect(intervalSeconds(intervals, 1)).toBe(60)
    expect(intervalSeconds(intervals, 4)).toBe(345_600)
    expect(intervalSeconds([], 2)).toBeUndefined()
  })
})

describe('countdown', () => {
  it('keeps the two largest units', () => {
    expect(countdownParts((2 * 60 + 14) * 60_000)).toMatchObject({ unit: 'hours', h: 2, m: 14 })
    expect(countdownParts((26 * 60 + 5) * 60_000)).toMatchObject({ unit: 'days', d: 1, h: 2 })
    expect(countdownParts(5 * 60_000)).toMatchObject({ unit: 'minutes', m: 5 })
  })

  it('rounds a partial minute up and says "soon" under it', () => {
    expect(countdownParts(61_000)).toMatchObject({ unit: 'minutes', m: 2 })
    expect(countdownParts(0).unit).toBe('soon')
    expect(countdownParts(-5_000).unit).toBe('soon')
  })
})

describe('?deck= param', () => {
  it('accepts a positive integer and nothing else', () => {
    expect(parseDeckParam('12')).toBe(12)
    expect(parseDeckParam(null)).toBeUndefined()
    expect(parseDeckParam('')).toBeUndefined()
    expect(parseDeckParam('abc')).toBeUndefined()
    expect(parseDeckParam('0')).toBeUndefined()
    expect(parseDeckParam('1.5')).toBeUndefined()
  })
})
