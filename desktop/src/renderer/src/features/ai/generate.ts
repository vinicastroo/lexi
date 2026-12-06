import type { CardDraft, GeneratedCard, Level } from '@/lib/api-types'
import { ApiError } from '@/lib/api'

export const TEXT_MAX = 10_000
export const COUNT_MIN = 5
export const COUNT_MAX = 30
export const COUNT_DEFAULT = 15
/** After this long the dialog admits that it is slow (PLAN 2.4). */
export const SLOW_AFTER_MS = 8_000

/** Errors of `POST /ai/generate` that have their own wording in states 2.4. */
export const AI_ERROR_CODES = [
  'no_api_key',
  'invalid_api_key',
  'busy',
  'offline',
  'billing',
  'bad_output',
] as const
export type AiErrorCode = (typeof AI_ERROR_CODES)[number]

/** The error code to show, or `unknown` for anything else (a TypeError means the engine is down). */
export function aiErrorCode(error: unknown): AiErrorCode | 'unknown' {
  if (error instanceof ApiError) {
    return (AI_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AiErrorCode)
      : 'unknown'
  }
  return 'unknown'
}

export interface GenerateValues {
  text: string
  deckId: number | null
  /** What is typed in the number field. */
  count: string
  level: Level
}

/** The number of cards typed, or null when it isn't a whole number from 5 to 30. */
export function parseCount(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null
  const count = Number(value)
  return count >= COUNT_MIN && count <= COUNT_MAX ? count : null
}

export type BlockReason = 'empty' | 'tooLong' | 'count' | 'deck'

/** Why Generate is disabled, or null when it can run. */
export function blockReason(values: GenerateValues): BlockReason | null {
  if (values.text.length > TEXT_MAX) return 'tooLong'
  if (values.text.trim().length === 0) return 'empty'
  if (values.deckId === null) return 'deck'
  if (parseCount(values.count) === null) return 'count'
  return null
}

/** Cards ticked by default: every new one, never the ones the deck already has. */
export function defaultSelection(cards: readonly GeneratedCard[]): Set<number> {
  const selected = new Set<number>()
  cards.forEach((card, index) => {
    if (!card.duplicate) selected.add(index)
  })
  return selected
}

export function toDrafts(
  cards: readonly GeneratedCard[],
  selected: ReadonlySet<number>,
): CardDraft[] {
  return cards
    .filter((_, index) => selected.has(index))
    .map(({ front, back, example, phonetic, notes }) => ({ front, back, example, phonetic, notes }))
}
