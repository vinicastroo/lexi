import type { CardOut } from '@/lib/api-types'
import { deckFixture, LONG_DECK_NAME } from '../decks/fixtures'

export { deckFixture, LONG_DECK_NAME }

const NOW = new Date('2026-12-06T12:00:00Z')
const HOUR = 3_600_000

export const LONG_FRONT =
  'to put up with something you can’t change even though it drives you absolutely crazy every single day'
export const LONG_EXAMPLE =
  'After three years of open-plan chaos, loud calls and meetings that could have been emails, she finally decided she was no longer willing to put up with something she could not change, so she asked for a quiet desk.'

export function cardFixture(overrides: Partial<CardOut> & { id: number }): CardOut {
  return {
    deck_id: 1,
    front: 'bring up',
    back: 'mencionar; trazer à tona',
    example: 'She brought up the budget at the end of the meeting.',
    phonetic: '/brɪŋ ʌp/',
    notes: null,
    audio_url: null,
    state: 'review',
    due: new Date(NOW.getTime() + 72 * HOUR).toISOString(),
    last_review: new Date(NOW.getTime() - 24 * HOUR).toISOString(),
    reps: 4,
    lapses: 0,
    stability: 9,
    difficulty: 5,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-12-05T10:00:00Z',
    ...overrides,
  }
}

const SAMPLE: Pick<CardOut, 'front' | 'back' | 'phonetic' | 'example'>[] = [
  {
    front: 'bring up',
    back: 'mencionar; trazer à tona',
    phonetic: '/brɪŋ ʌp/',
    example: 'She brought up the budget.',
  },
  {
    front: 'follow up on',
    back: 'dar seguimento a',
    phonetic: '/ˈfɑːloʊ ʌp ɑːn/',
    example: 'I’ll follow up on that email tomorrow.',
  },
  {
    front: 'deadline',
    back: 'prazo final',
    phonetic: '/ˈdedlaɪn/',
    example: 'The deadline is Friday at noon.',
  },
  { front: 'touch base', back: 'dar um alô; alinhar', phonetic: null, example: null },
  {
    front: 'push back on',
    back: 'discordar de; resistir a',
    phonetic: null,
    example: 'He pushed back on the timeline.',
  },
  {
    front: 'a blessing in disguise',
    back: 'um mal que veio para o bem',
    phonetic: null,
    example: null,
  },
]

/** `count` cards: some new, learning, young and mature, with a few that are missing optional fields. */
export function cardsFixture(count: number, start = 1): CardOut[] {
  return Array.from({ length: count }, (_, index) => {
    const base = SAMPLE[index % SAMPLE.length] ?? SAMPLE[0]!
    const n = start + index
    const kind = n % 4
    return cardFixture({
      id: n,
      front: index >= SAMPLE.length ? `${base.front} (${n})` : base.front,
      back: base.back,
      phonetic: base.phonetic,
      example: base.example,
      state: kind === 0 ? 'new' : kind === 1 ? 'learning' : 'review',
      stability: kind === 2 ? 4 : kind === 3 ? 40 : null,
      reps: kind === 0 ? 0 : 3,
      due: new Date(
        NOW.getTime() + (kind === 1 ? 0.2 : kind === 2 ? 72 : 24 * 30) * HOUR,
      ).toISOString(),
    })
  })
}

export const LONG_CARDS: CardOut[] = [
  cardFixture({
    id: 900,
    front: LONG_FRONT,
    example: LONG_EXAMPLE,
    back: 'suportar algo que você não pode mudar, mesmo que isso te tire do sério todos os dias',
  }),
  ...cardsFixture(4, 901),
]

export const DECK = deckFixture({
  id: 1,
  name: 'Meetings, emails and interviews',
  total: 15,
  reviewDue: 9,
  learningDue: 3,
  newCards: 5,
  learning: 4,
  mature: 5,
})
