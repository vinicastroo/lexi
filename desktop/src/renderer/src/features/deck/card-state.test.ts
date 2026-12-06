import { describe, expect, it } from 'vitest'
import { cardChip, estimateRows } from './card-state'

describe('cardChip', () => {
  it.each([
    [{ state: 'new', stability: null }, 'new', 'info'],
    [{ state: 'learning', stability: 1 }, 'learning', 'warn'],
    [{ state: 'relearning', stability: 1 }, 'learning', 'warn'],
    [{ state: 'review', stability: 20.9 }, 'young', 'neutral'],
    [{ state: 'review', stability: 21 }, 'mature', 'success'],
    [{ state: 'review', stability: null }, 'young', 'neutral'],
  ] as const)('%j', (card, key, tone) => {
    expect(cardChip(card)).toEqual({ key, tone })
  })
})

describe('estimateRows', () => {
  it('counts non-empty lines minus a header', () => {
    expect(estimateRows('front,back\na,b\n\nc,d\n')).toBe(2)
    expect(estimateRows('﻿front;back\r\na;b')).toBe(1)
    expect(estimateRows('a,b\nc,d')).toBe(2)
    expect(estimateRows('')).toBe(0)
  })
})
