import type { Board } from '@/boards/types'
import {
  CUSTOM_DECK,
  DECKS_DEFAULT,
  LONG_DECK_NAME,
  LONG_PT_DECK_NAME,
  deckFixture,
  manyDecks,
} from '../decks/fixtures'
import { overviewFixture, todayProps } from './fixtures'
import { TodayView, type TodayViewProps } from './TodayView'

const SECTION = '1.1 · Today'

function board(id: string, state: string, props: () => TodayViewProps): Board {
  return {
    id: `1.1-today-${id}`,
    title: `1.1 · Today · ${state}`,
    section: SECTION,
    layout: 'app',
    nav: 'today',
    render: () => <TodayView {...props()} />,
  }
}

const notStudied = { studied_today: false, at_risk: false }

const longDecks = [
  deckFixture({
    id: 1,
    name: LONG_DECK_NAME,
    total: 1234,
    reviewDue: 1100,
    learningDue: 34,
    newCards: 5,
    mature: 700,
  }),
  deckFixture({
    id: 2,
    name: LONG_PT_DECK_NAME,
    topic: 'work',
    level: 'advanced',
    total: 9999,
    reviewDue: 1234,
    learningDue: 0,
    newCards: 0,
    mature: 4000,
  }),
  deckFixture({
    id: 3,
    name: 'Negociação e liderança no trabalho para quem está começando agora em uma empresa grande',
    topic: 'tech',
    level: 'basic',
    total: 1234,
    reviewDue: 87,
    newCards: 15,
    mature: 12,
  }),
  deckFixture({
    id: 4,
    name: 'Supercalifragilisticexpialidocious-vocabulary-without-any-spaces-at-all',
    topic: 'science',
    level: 'intermediate',
    total: 1234,
    reviewDue: 3,
    newCards: 0,
    mature: 1000,
  }),
]

export const boards: Board[] = [
  board('default', 'default', () =>
    todayProps(DECKS_DEFAULT, { overview: overviewFixture({ streak: notStudied }) }),
  ),
  {
    id: '1.1-today-empty-first-time',
    title: '1.1 · Today · empty first time',
    section: SECTION,
    layout: 'app',
    nav: 'today',
    render: () => (
      <TodayView
        {...todayProps([], {
          overview: overviewFixture({
            reviews: 0,
            streak: { current: 0, best: 0, studied_today: false, at_risk: false },
          }),
          plan: { newCards: 0, learning: 0, review: 0, total: 0, nextDueAt: null, studyDecks: [] },
        })}
      />
    ),
  },
  board('all-done', 'all done today', () => {
    const decks = DECKS_DEFAULT.map((deck, index) =>
      deckFixture({
        id: deck.id,
        name: deck.name,
        topic: deck.topic,
        level: deck.level,
        total: deck.counts.total,
        reviewDue: 0,
        learningDue: 0,
        newCards: 0,
        mature: deck.counts.mature,
        nextDueAt: index === 0 ? '2026-12-06T15:00:00Z' : '2026-12-07T09:00:00Z',
      }),
    )
    return todayProps(decks, { overview: overviewFixture({ reviews: 34, goal: 30 }), tomorrow: 21 })
  }),
  board('one-item', 'one item', () =>
    todayProps(
      [
        deckFixture({
          id: 1,
          name: 'Job interview English',
          total: 15,
          reviewDue: 1,
          learningDue: 0,
          newCards: 0,
          mature: 4,
        }),
      ],
      { overview: overviewFixture({ reviews: 29, goal: 30 }), tomorrow: 0 },
    ),
  ),
  board('many', 'many', () =>
    todayProps(manyDecks(40), { overview: overviewFixture({ reviews: 3, goal: 120 }) }, 400),
  ),
  board('very-long-text', 'very long text', () => todayProps(longDecks, { tomorrow: 1234 })),
  board('custom-deck', 'custom deck without topic or level', () =>
    todayProps(
      [
        CUSTOM_DECK,
        {
          ...CUSTOM_DECK,
          id: 20,
          name: 'Words from a podcast',
          counts: { ...CUSTOM_DECK.counts, due_now: 6, review_due: 6, next_due_at: null },
        },
      ].map((deck, i) =>
        i === 0
          ? { ...deck, counts: { ...deck.counts, due_now: 12, review_due: 12, next_due_at: null } }
          : deck,
      ),
    ),
  ),
  board('first-load', 'first load', () => ({
    ...todayProps(),
    status: 'loading' as const,
    overview: undefined,
    decks: undefined,
    plan: undefined,
  })),
  board('refresh', 'refresh', () => todayProps(DECKS_DEFAULT.slice(0, 4), { retrying: true })),
  board('error', 'couldn’t load', () => ({
    ...todayProps(),
    status: 'error' as const,
    overview: undefined,
    decks: undefined,
    plan: undefined,
  })),
  board('streak-0', 'streak 0', () =>
    todayProps(DECKS_DEFAULT.slice(0, 4), {
      overview: overviewFixture({
        reviews: 0,
        streak: { current: 0, best: 0, studied_today: false, at_risk: false },
      }),
    }),
  ),
  board('streak-at-risk', 'streak at risk', () =>
    todayProps(DECKS_DEFAULT.slice(0, 4), {
      hour: 20,
      overview: overviewFixture({
        reviews: 0,
        streak: { current: 12, studied_today: false, at_risk: true },
      }),
    }),
  ),
  board('streak-extended', 'streak extended today', () =>
    todayProps(DECKS_DEFAULT.slice(0, 4), {
      overview: overviewFixture({
        reviews: 8,
        streak: { current: 13, studied_today: true, at_risk: false },
      }),
    }),
  ),
]
