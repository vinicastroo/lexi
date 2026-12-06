import type { DeckOut } from '@/lib/api-types'
import { TOPICS, type Level, type Topic } from '@/lib/domain'

export type DeckLevelFilter = 'all' | Level

export interface DeckFilters {
  search: string
  level: DeckLevelFilter
}

/** Case and accent insensitive, so "negociacao" finds "Negociação". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

export function filterDecks(decks: readonly DeckOut[], { search, level }: DeckFilters): DeckOut[] {
  const needle = normalize(search)
  return decks.filter((deck) => {
    if (level !== 'all' && deck.level !== level) return false
    if (!needle) return true
    return normalize(`${deck.name} ${deck.description ?? ''}`).includes(needle)
  })
}

export interface DeckSection {
  /** `null` is "Other": custom decks without an environment. */
  topic: Topic | null
  decks: DeckOut[]
}

/** Sections in the environment order of the product, custom decks last under "Other". */
export function groupByTopic(decks: readonly DeckOut[]): DeckSection[] {
  const sections: DeckSection[] = []
  for (const topic of TOPICS) {
    const inTopic = decks.filter((deck) => deck.topic === topic)
    if (inTopic.length > 0) sections.push({ topic, decks: inTopic })
  }
  const other = decks.filter((deck) => deck.topic === null)
  if (other.length > 0) sections.push({ topic: null, decks: other })
  return sections
}
