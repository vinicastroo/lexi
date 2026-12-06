import type { CardOut, IntervalPreview, Rating, StudyCounts } from '@/lib/api-types'
import type { RatingKey } from '@/lib/domain'

/** Ratings in button order: key 1 to 4. */
export const RATING_ORDER: readonly { rating: Rating; key: RatingKey }[] = [
  { rating: 1, key: 'again' },
  { rating: 2, key: 'hard' },
  { rating: 3, key: 'good' },
  { rating: 4, key: 'easy' },
]

/** The Tailwind text size of the English word: 48 px, then 34, then 26 as it gets longer. */
export type WordSize = 'text-word' | 'text-hero' | 'text-heading'

export const WORD_LIMITS = { large: 24, medium: 56 } as const

export function wordSizeClass(text: string): WordSize {
  const length = text.trim().length
  if (length <= WORD_LIMITS.large) return 'text-word'
  if (length <= WORD_LIMITS.medium) return 'text-hero'
  return 'text-heading'
}

/** The word on the back sits above the meaning, one step smaller than on the front. */
export type BackWordSize = 'text-heading' | 'text-title'

export function backWordSizeClass(text: string): BackWordSize {
  return text.trim().length <= 40 ? 'text-heading' : 'text-title'
}

/** A card is new until its first answer. */
export function isNewCard(card: Pick<CardOut, 'reps'>): boolean {
  return card.reps === 0
}

/** The interval preview of a rating, or undefined when the engine left it out. */
export function intervalSeconds(
  intervals: readonly IntervalPreview[],
  rating: Rating,
): number | undefined {
  return intervals.find((item) => item.rating === rating)?.seconds
}

/** Share of the session done: answered / (answered + still in the queue). 0 when empty. */
export function sessionProgress(answered: number, counts: StudyCounts): number {
  const remaining = counts.new + counts.learning + counts.review
  const total = answered + remaining
  return total > 0 ? Math.min(1, answered / total) : 0
}

export function sessionTotal(answered: number, counts: StudyCounts): number {
  return answered + counts.new + counts.learning + counts.review
}

/** Milliseconds from showing the card to answering it; never negative. */
export function elapsedMs(shownAt: number, now: number): number {
  return Math.max(0, Math.round(now - shownAt))
}

/** After an undo the restored card is back in the queue: put it in its bucket again. */
export function bumpCounts(
  counts: StudyCounts,
  card: Pick<CardOut, 'reps' | 'state'>,
): StudyCounts {
  if (isNewCard(card)) return { ...counts, new: counts.new + 1 }
  if (card.state === 'review') return { ...counts, review: counts.review + 1 }
  return { ...counts, learning: counts.learning + 1 }
}

export interface Countdown {
  unit: 'days' | 'hours' | 'minutes' | 'soon'
  d: number
  h: number
  m: number
}

/** "2h 14m": the two largest units of the wait. */
export function countdownParts(ms: number): Countdown {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000))
  const d = Math.floor(totalMinutes / 1440)
  const h = Math.floor((totalMinutes % 1440) / 60)
  const m = totalMinutes % 60
  if (d > 0) return { unit: 'days', d, h, m }
  if (h > 0) return { unit: 'hours', d, h, m }
  if (m > 0) return { unit: 'minutes', d, h, m }
  return { unit: 'soon', d, h, m }
}

/** A save slower than this shows a spinner on the pressed rating button. */
export const SLOW_SAVE_MS = 1000

/** Reads `?deck=<id>`; anything else means "all decks". */
export function parseDeckParam(value: string | null): number | undefined {
  if (!value) return undefined
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : undefined
}
