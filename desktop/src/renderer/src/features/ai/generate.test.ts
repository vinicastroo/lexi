import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import {
  aiErrorCode,
  blockReason,
  defaultSelection,
  parseCount,
  toDrafts,
  TEXT_MAX,
  type GenerateValues,
} from './generate'

const values = (patch: Partial<GenerateValues> = {}): GenerateValues => ({
  text: 'job interviews',
  deckId: 1,
  count: '15',
  level: 'intermediate',
  ...patch,
})

describe('parseCount', () => {
  it.each([
    ['5', 5],
    ['15', 15],
    ['30', 30],
    [' 12 ', 12],
  ])('accepts %j', (input, expected) => expect(parseCount(input)).toBe(expected))

  it.each(['', '4', '31', '1.5', '-5', 'abc', '1e1'])('rejects %j', (input) =>
    expect(parseCount(input)).toBeNull(),
  )
})

describe('blockReason', () => {
  it('lets a good form through', () => expect(blockReason(values())).toBeNull())

  it('blocks an empty or blank text', () => {
    expect(blockReason(values({ text: '' }))).toBe('empty')
    expect(blockReason(values({ text: '  \n ' }))).toBe('empty')
  })

  it('blocks a text over the limit, but not one exactly at it', () => {
    expect(blockReason(values({ text: 'a'.repeat(TEXT_MAX) }))).toBeNull()
    expect(blockReason(values({ text: 'a'.repeat(TEXT_MAX + 1) }))).toBe('tooLong')
  })

  it('blocks without a deck or with a bad count', () => {
    expect(blockReason(values({ deckId: null }))).toBe('deck')
    expect(blockReason(values({ count: '3' }))).toBe('count')
  })
})

describe('aiErrorCode', () => {
  it('knows the codes of states 2.4', () => {
    for (const code of [
      'no_api_key',
      'invalid_api_key',
      'busy',
      'offline',
      'billing',
      'bad_output',
    ]) {
      expect(aiErrorCode(new ApiError(503, code, 'x'))).toBe(code)
    }
  })

  it('anything else is unknown', () => {
    expect(aiErrorCode(new ApiError(500, 'weird', 'x'))).toBe('unknown')
    expect(aiErrorCode(new TypeError('Failed to fetch'))).toBe('unknown')
    expect(aiErrorCode('nope')).toBe('unknown')
  })
})

describe('selection', () => {
  const cards = [
    { front: 'a', back: 'A', example: 'ex a', phonetic: null, notes: null, duplicate: false },
    { front: 'b', back: 'B', example: null, phonetic: '/b/', notes: 'n', duplicate: true },
    { front: 'c', back: 'C', example: null, phonetic: null, notes: null, duplicate: false },
  ]

  it('ticks every new card and leaves duplicates off', () => {
    expect([...defaultSelection(cards)]).toEqual([0, 2])
  })

  it('turns the picked cards into drafts without the duplicate flag', () => {
    expect(toDrafts(cards, new Set([1, 2]))).toEqual([
      { front: 'b', back: 'B', example: null, phonetic: '/b/', notes: 'n' },
      { front: 'c', back: 'C', example: null, phonetic: null, notes: null },
    ])
  })
})
