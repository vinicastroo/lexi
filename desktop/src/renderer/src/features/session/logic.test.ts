import { describe, expect, it } from 'vitest'
import {
  burstPalette,
  burstPieces,
  headlineKind,
  parseSessionState,
  sessionFlags,
  TOUGH_AGAIN_RATIO,
} from './logic'
import { OVERVIEW, OVERVIEW_EARLIER, OVERVIEW_GOAL } from './fixtures'

describe('headlineKind', () => {
  it('flawless when nothing was missed', () => {
    expect(headlineKind({ reviews: 18, again: 0 })).toBe('flawless')
  })

  it('nice for an ordinary session', () => {
    expect(headlineKind({ reviews: 24, again: 3 })).toBe('nice')
    expect(headlineKind({ reviews: 10, again: 3 })).toBe('nice')
  })

  it('tough from 40% Again, exactly on the line included', () => {
    expect(TOUGH_AGAIN_RATIO).toBe(0.4)
    expect(headlineKind({ reviews: 10, again: 4 })).toBe('tough')
    expect(headlineKind({ reviews: 15, again: 7 })).toBe('tough')
    expect(headlineKind({ reviews: 5, again: 5 })).toBe('tough')
  })

  it('has a neutral headline when nothing was reviewed', () => {
    expect(headlineKind({ reviews: 0, again: 0 })).toBe('empty')
  })
})

describe('sessionFlags', () => {
  it('extends the streak when the session holds all of today’s reviews', () => {
    expect(sessionFlags({ reviews: 24 }, OVERVIEW)).toEqual({
      streakExtended: true,
      goalReachedNow: false,
    })
  })

  it('does not add +1 when an earlier session already counted today', () => {
    expect(sessionFlags({ reviews: 24 }, OVERVIEW_EARLIER).streakExtended).toBe(false)
  })

  it('reaches the goal now only when it was out of reach before the session', () => {
    expect(sessionFlags({ reviews: 24 }, OVERVIEW_GOAL).goalReachedNow).toBe(true)
    // 70 reviews today, 24 of them now: the goal of 30 was already met before.
    expect(sessionFlags({ reviews: 24 }, OVERVIEW_EARLIER).goalReachedNow).toBe(false)
  })

  it('never extends a streak that is not running or not studied today', () => {
    const idle = { ...OVERVIEW, streak: { ...OVERVIEW.streak, studied_today: false } }
    expect(sessionFlags({ reviews: 3 }, idle).streakExtended).toBe(false)
    const zero = { ...OVERVIEW, streak: { ...OVERVIEW.streak, current: 0 } }
    expect(sessionFlags({ reviews: 3 }, zero).streakExtended).toBe(false)
  })
})

describe('burst', () => {
  it('is deterministic, with the asked number of pieces inside the stage', () => {
    const pieces = burstPieces(18)
    expect(pieces).toHaveLength(18)
    expect(burstPieces(18)).toEqual(pieces)
    for (const piece of pieces) {
      expect(Math.hypot(piece.tx, piece.ty)).toBeLessThan(150)
      expect(piece.tone).toBeGreaterThanOrEqual(0)
      expect(piece.tone).toBeLessThan(3)
      expect(piece.delay).toBeLessThan(200)
    }
    expect(new Set(pieces.map((piece) => piece.id)).size).toBe(18)
  })

  it('uses the deck colour first, and the brand colours without one', () => {
    expect(burstPalette('grape')).toEqual([
      'bg-deck-grape-strong',
      'bg-accent',
      'bg-deck-grape-text',
    ])
    expect(burstPalette()[0]).toBe('bg-accent')
    expect(burstPalette('nope' as never)[0]).toBe('bg-accent')
  })
})

describe('parseSessionState', () => {
  it('reads what Study sends', () => {
    expect(
      parseSessionState({ since: '2026-12-06T15:00:00.000Z', deckId: 3, deckColor: 'sky' }),
    ).toEqual({ since: '2026-12-06T15:00:00.000Z', deckId: 3, deckColor: 'sky' })
  })

  it('accepts a session over all decks', () => {
    expect(parseSessionState({ since: '2026-12-06T15:00:00.000Z' })).toEqual({
      since: '2026-12-06T15:00:00.000Z',
      deckId: undefined,
      deckColor: undefined,
    })
  })

  it('rejects anything else: the page was opened directly', () => {
    expect(parseSessionState(null)).toBeNull()
    expect(parseSessionState(undefined)).toBeNull()
    expect(parseSessionState('x')).toBeNull()
    expect(parseSessionState({})).toBeNull()
    expect(parseSessionState({ since: 'yesterday' })).toBeNull()
    expect(parseSessionState({ since: 42 })).toBeNull()
  })

  it('drops unknown colours and ids that are not numbers', () => {
    expect(
      parseSessionState({ since: '2026-12-06T15:00:00Z', deckId: '3', deckColor: 'pink' }),
    ).toMatchObject({
      deckId: undefined,
      deckColor: undefined,
    })
  })
})
