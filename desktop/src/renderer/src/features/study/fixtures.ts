import type { CardOut, DeckRef, StudyCard, StudyCounts, StudyNext } from '@/lib/api-types'

/** A fixed "now" so boards and tests never depend on the clock. */
export const NOW = new Date('2026-12-06T15:30:00Z')

const MINUTE = 60
const HOUR = 3600
const DAY = 86400

export const DECK_WORK: DeckRef = {
  id: 3,
  name: 'Work · Intermediate',
  color: 'sky',
  cover: 'work',
}
export const DECK_LONG: DeckRef = {
  id: 8,
  name: 'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager',
  color: 'grape',
  cover: 'chat',
}

export function makeCard(overrides: Partial<CardOut> = {}): CardOut {
  return {
    id: 101,
    deck_id: 3,
    front: 'bring up',
    back: 'mencionar; tocar num assunto',
    example: 'Could you bring up the budget at tomorrow’s meeting?',
    phonetic: '/brɪŋ ʌp/',
    notes: 'Também significa criar (uma criança): “She was brought up in Recife.”',
    audio_url: null,
    state: 'learning',
    due: '2026-12-06T15:00:00Z',
    last_review: '2026-12-05T15:00:00Z',
    reps: 3,
    lapses: 0,
    stability: 4.2,
    difficulty: 5.1,
    created_at: '2026-11-20T12:00:00Z',
    updated_at: '2026-12-05T15:00:00Z',
    ...overrides,
  }
}

export function makeIntervals(
  seconds: [number, number, number, number] = [10 * MINUTE, DAY, 3 * DAY, 8 * DAY],
) {
  return seconds.map((value, index) => ({
    rating: (index + 1) as 1 | 2 | 3 | 4,
    due: new Date(NOW.getTime() + value * 1000).toISOString(),
    seconds: value,
  }))
}

export function makeStudyCard(
  card: Partial<CardOut> = {},
  deck: DeckRef = DECK_WORK,
  intervals = makeIntervals(),
): StudyCard {
  return { card: makeCard({ deck_id: deck.id, ...card }), deck, intervals }
}

export const COUNTS: StudyCounts = { new: 8, learning: 3, review: 12 }

export function makeNext(item: StudyCard | null, counts: StudyCounts = COUNTS): StudyNext {
  return { card: item, counts, next_due_at: null }
}

export const FRONT_NEW = makeStudyCard({
  reps: 0,
  state: 'learning',
  last_review: null,
  notes: null,
})
export const CARD_REVIEW = makeStudyCard({
  front: 'run out of',
  back: 'ficar sem; esgotar',
  phonetic: '/rʌn aʊt ʌv/',
  example: 'We ran out of coffee before the stand-up even started.',
  notes: null,
  state: 'review',
  reps: 9,
  lapses: 1,
})
export const CARD_MINIMAL = makeStudyCard(
  {
    front: 'deadline',
    back: 'prazo final',
    example: null,
    phonetic: null,
    notes: null,
    state: 'review',
    reps: 5,
  },
  DECK_WORK,
)

export const LONG_FRONT =
  'to put up with something you cannot change, even when it keeps interrupting your focus and your plans for the whole week'
export const LONG_BACK =
  'tolerar, aguentar ou suportar algo que não dá pra mudar, mesmo quando isso atrapalha o seu foco, o seu humor e os seus planos da semana; usado em contextos informais e também no trabalho. ' +
  'Em inglês britânico aparece muito em reclamações educadas sobre barulho, prazos apertados e reuniões que se arrastam por horas sem nenhuma decisão. ' +
  'Não confunda com “put up” sozinho (hospedar alguém ou montar algo).'
export const LONG_EXAMPLE =
  'I can put up with a noisy office, but I draw the line at meetings that run an hour over without anyone taking notes.'

export const CARD_LONG = makeStudyCard(
  {
    front: LONG_FRONT,
    back: LONG_BACK,
    example: LONG_EXAMPLE,
    phonetic: null,
    notes:
      'Phrasal verb de três partes (put + up + with): o objeto vem sempre depois de “with”, nunca no meio. Registro neutro, comum em conversas e e-mails.',
    state: 'review',
    reps: 12,
    lapses: 4,
  },
  DECK_LONG,
)

export const NOTHING_DUE: StudyNext = {
  card: null,
  counts: { new: 0, learning: 0, review: 0 },
  next_due_at: new Date(NOW.getTime() + (2 * HOUR + 14 * MINUTE) * 1000).toISOString(),
}
