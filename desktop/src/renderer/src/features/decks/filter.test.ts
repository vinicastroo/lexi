import { describe, expect, it } from 'vitest'
import { filterDecks, groupByTopic, normalize } from './filter'
import { DECKS_DEFAULT, deckFixture } from './fixtures'

describe('filterDecks', () => {
  it('ignores case and accents', () => {
    expect(normalize('  Negociação ')).toBe('negociacao')
    const found = filterDecks(DECKS_DEFAULT, { search: 'NEGOCIACAO', level: 'all' })
    expect(found.map((d) => d.id)).toEqual([7])
  })
  it('filters by level and combines with the search', () => {
    expect(
      filterDecks(DECKS_DEFAULT, { search: '', level: 'basic' }).every((d) => d.level === 'basic'),
    ).toBe(true)
    expect(filterDecks(DECKS_DEFAULT, { search: 'airport', level: 'basic' })).toEqual([])
    expect(
      filterDecks(DECKS_DEFAULT, { search: 'interview english', level: 'advanced' }),
    ).toHaveLength(1)
  })
  it('custom decks have no level, so a level filter hides them', () => {
    expect(
      filterDecks([deckFixture({ level: null, topic: null })], { search: '', level: 'basic' }),
    ).toEqual([])
  })
})

describe('groupByTopic', () => {
  it('orders environments like the product and puts custom decks under Other', () => {
    const sections = groupByTopic(DECKS_DEFAULT)
    expect(sections.map((s) => s.topic)).toEqual([
      'work',
      'tech',
      'science',
      'relationships',
      'travel',
      'food',
      'health',
      null,
    ])
    expect(sections.at(-1)?.decks.map((d) => d.id)).toEqual([10])
  })
})
