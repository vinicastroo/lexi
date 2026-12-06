import { describe, expect, it } from 'vitest'
import { DECKS_DEFAULT, deckFixture } from '../decks/fixtures'
import { buildPlan, decksByNextDue, dueTomorrow, greetingFor } from './plan'
import { overviewFixture } from './fixtures'

describe('buildPlan', () => {
  it('adds up reviews, learning and new cards', () => {
    const decks = [
      deckFixture({ id: 1, reviewDue: 4, learningDue: 2, newCards: 5 }),
      deckFixture({ id: 2, reviewDue: 1, learningDue: 0, newCards: 3 }),
    ]
    const plan = buildPlan(decks, overviewFixture())
    expect(plan).toMatchObject({ review: 5, learning: 2, newCards: 8, total: 15 })
  })

  it('caps new cards by what is left of the daily allowance', () => {
    const decks = [deckFixture({ id: 1, newCards: 10 }), deckFixture({ id: 2, newCards: 10 })]
    const plan = buildPlan(decks, overviewFixture({ newLearned: 12 }), 15)
    expect(plan.newCards).toBe(3)
    expect(buildPlan(decks, overviewFixture({ newLearned: 20 }), 15).newCards).toBe(0)
  })

  it('lists decks with something to study, most due first, and finds the next due date', () => {
    const decks = [
      deckFixture({
        id: 1,
        reviewDue: 0,
        learningDue: 0,
        newCards: 0,
        nextDueAt: '2026-12-07T00:00:00Z',
      }),
      deckFixture({ id: 2, reviewDue: 1, learningDue: 0, newCards: 0 }),
      deckFixture({ id: 3, reviewDue: 5, learningDue: 0, newCards: 0 }),
      deckFixture({
        id: 4,
        reviewDue: 0,
        learningDue: 0,
        newCards: 0,
        nextDueAt: '2026-12-06T15:00:00Z',
      }),
    ]
    const plan = buildPlan(decks, overviewFixture())
    expect(plan.studyDecks.map((d) => d.id)).toEqual([3, 2])
    expect(plan.nextDueAt).toBe('2026-12-06T15:00:00Z')
    expect(decksByNextDue(decks).map((d) => d.id)).toEqual([4, 1, 2, 3])
  })

  it('works on the default fixture', () => {
    expect(buildPlan(DECKS_DEFAULT, overviewFixture()).total).toBeGreaterThan(0)
  })
})

describe('greetingFor and dueTomorrow', () => {
  it('picks the greeting by hour', () => {
    expect([2, 9, 14, 20].map(greetingFor)).toEqual(['evening', 'morning', 'afternoon', 'evening'])
  })
  it('reads tomorrow from the forecast', () => {
    expect(
      dueTomorrow([
        { date: 'a', due: 3 },
        { date: 'b', due: 21 },
      ]),
    ).toBe(21)
    expect(dueTomorrow(undefined)).toBe(0)
  })
})
