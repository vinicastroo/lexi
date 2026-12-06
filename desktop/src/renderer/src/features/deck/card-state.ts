import type { ChipTone } from '@/components/ui'
import type { CardOut } from '@/lib/api-types'

/** Stability (days) from which a review card counts as mature, as in the stats breakdown. */
export const MATURE_STABILITY_DAYS = 21

export type CardChipKey = 'new' | 'learning' | 'young' | 'mature'

/** The state chip of a row: new, learning (and relearning), young or mature. */
export function cardChip(card: Pick<CardOut, 'state' | 'stability'>): {
  key: CardChipKey
  tone: ChipTone
} {
  if (card.state === 'new') return { key: 'new', tone: 'info' }
  if (card.state === 'learning' || card.state === 'relearning')
    return { key: 'learning', tone: 'warn' }
  return (card.stability ?? 0) >= MATURE_STABILITY_DAYS
    ? { key: 'mature', tone: 'success' }
    : { key: 'young', tone: 'neutral' }
}

/** Rows of a CSV file for the "Importing N cards…" line: non-empty lines, minus a header row. */
export function estimateRows(text: string): number {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (lines.length === 0) return 0
  const first = (lines[0] ?? '').toLowerCase().replace(/^\uFEFF/, '')
  const hasHeader = /^["']?(front|frente|word|palavra)\b/.test(first)
  return hasHeader ? lines.length - 1 : lines.length
}
