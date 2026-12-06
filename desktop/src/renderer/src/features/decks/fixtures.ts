import type { DeckOut } from '@/lib/api-types'
import { COVER_KEYS, DECK_COLORS, LEVELS, TOPICS, TOPIC_DEFAULTS } from '@/lib/domain'

export const LONG_DECK_NAME =
  'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager'
export const LONG_PT_DECK_NAME =
  'Negociação e liderança no trabalho: reuniões, feedback e conversas difíceis'

const NOW = '2026-12-06T12:00:00Z'

export interface DeckFixtureOptions {
  id?: number
  name?: string
  description?: string | null
  topic?: DeckOut['topic']
  level?: DeckOut['level']
  color?: DeckOut['color']
  cover?: DeckOut['cover']
  total?: number
  newCards?: number
  reviewDue?: number
  learningDue?: number
  learning?: number
  mature?: number
  nextDueAt?: string | null
}

/** A deck with counts that add up (due now = reviews due + learning due). */
export function deckFixture({
  id = 1,
  name = 'Meetings, emails and interviews',
  description = 'Phrasal verbs, email phrases and common job interview questions.',
  topic = 'work',
  level = 'intermediate',
  color,
  cover,
  total = 15,
  newCards = 5,
  reviewDue = 4,
  learningDue = 1,
  learning = 2,
  mature = 6,
  nextDueAt = '2026-12-06T15:00:00Z',
}: DeckFixtureOptions = {}): DeckOut {
  const defaults = topic
    ? TOPIC_DEFAULTS[topic]
    : { color: 'grape' as const, cover: 'books' as const }
  return {
    id,
    name,
    description,
    topic,
    level,
    color: color ?? defaults.color,
    cover: cover ?? defaults.cover,
    library_key: null,
    created_at: NOW,
    updated_at: NOW,
    counts: {
      total,
      new: newCards,
      learning,
      review_due: reviewDue,
      due_now: reviewDue + learningDue,
      mature,
      next_due_at: reviewDue + learningDue === 0 ? nextDueAt : null,
    },
  }
}

/** Ten decks with something due, in every environment: the default Today and Decks. */
export const DECKS_DEFAULT: DeckOut[] = [
  deckFixture({
    id: 1,
    name: LONG_DECK_NAME,
    total: 1234,
    reviewDue: 29,
    learningDue: 5,
    newCards: 5,
    learning: 12,
    mature: 540,
  }),
  deckFixture({
    id: 2,
    name: 'Job interview English',
    topic: 'work',
    level: 'advanced',
    total: 15,
    reviewDue: 7,
    learningDue: 0,
    newCards: 8,
    mature: 3,
  }),
  deckFixture({
    id: 3,
    name: 'Everyday devices and apps',
    topic: 'tech',
    level: 'basic',
    total: 15,
    reviewDue: 3,
    learningDue: 0,
    newCards: 0,
    mature: 11,
  }),
  deckFixture({
    id: 4,
    name: 'Cooking and ordering out',
    topic: 'food',
    level: 'basic',
    total: 15,
    reviewDue: 0,
    learningDue: 0,
    newCards: 15,
    mature: 0,
  }),
  deckFixture({
    id: 5,
    name: 'At the airport and the hotel',
    topic: 'travel',
    level: 'intermediate',
    total: 15,
    reviewDue: 2,
    learningDue: 1,
    newCards: 4,
    mature: 5,
  }),
  deckFixture({
    id: 6,
    name: 'Doctor, pharmacy and gym',
    topic: 'health',
    level: 'intermediate',
    total: 15,
    reviewDue: 6,
    learningDue: 0,
    newCards: 0,
    mature: 9,
  }),
  deckFixture({
    id: 7,
    name: LONG_PT_DECK_NAME,
    topic: 'work',
    level: 'advanced',
    total: 9999,
    reviewDue: 112,
    learningDue: 8,
    newCards: 0,
    mature: 4000,
  }),
  deckFixture({
    id: 8,
    name: 'Dating, friends and family',
    topic: 'relationships',
    level: 'basic',
    total: 15,
    reviewDue: 1,
    learningDue: 0,
    newCards: 0,
    mature: 14,
  }),
  deckFixture({
    id: 9,
    name: 'Science news and podcasts',
    topic: 'science',
    level: 'advanced',
    total: 15,
    reviewDue: 0,
    learningDue: 0,
    newCards: 3,
    mature: 2,
  }),
  deckFixture({
    id: 10,
    name: 'My custom words',
    description: null,
    topic: null,
    level: null,
    cover: 'books',
    color: 'grape',
    total: 42,
    reviewDue: 0,
    learningDue: 0,
    newCards: 0,
    mature: 42,
    nextDueAt: '2026-12-07T09:00:00Z',
  }),
]

/** A custom deck: no environment, no level, so the tile shows only cover and name. */
export const CUSTOM_DECK = DECKS_DEFAULT[9] as DeckOut

/** A deck without cards: "Empty · add cards". */
export const EMPTY_DECK = deckFixture({
  id: 11,
  name: 'Brand new',
  description: null,
  topic: null,
  level: null,
  cover: 'chat',
  color: 'rose',
  total: 0,
  newCards: 0,
  reviewDue: 0,
  learningDue: 0,
  learning: 0,
  mature: 0,
})

/** `count` decks cycling through topics, levels, colours and covers. */
export function manyDecks(count: number): DeckOut[] {
  return Array.from({ length: count }, (_, index) => {
    const topic = TOPICS[index % TOPICS.length] ?? 'work'
    const level = LEVELS[index % LEVELS.length] ?? 'basic'
    const custom = index % 9 === 8
    return deckFixture({
      id: 100 + index,
      name: custom
        ? `Custom deck ${index + 1}`
        : index % 7 === 0
          ? `${LONG_DECK_NAME} (${index + 1})`
          : `${topic[0]?.toUpperCase()}${topic.slice(1)} ${level} · part ${index + 1}`,
      topic: custom ? null : topic,
      level: custom ? null : level,
      color: custom ? DECK_COLORS[index % DECK_COLORS.length] : undefined,
      cover: custom ? COVER_KEYS[(index + 8) % COVER_KEYS.length] : undefined,
      total: 15 + ((index * 37) % 1200),
      reviewDue: (index * 7) % 23,
      learningDue: index % 3,
      newCards: (index * 5) % 11,
      mature: (index * 3) % 15,
    })
  })
}
