import type { LibraryDeckOut } from '@/lib/api-types'
import { LEVELS, TOPICS, type Level, type Topic } from '@/lib/domain'

export type LibraryLevelFilter = 'all' | Level

/** Decks of the library by environment and level, sorted like the product (topics, then levels). */
export function sectionsOf(
  decks: readonly LibraryDeckOut[],
  level: LibraryLevelFilter,
): { topic: Topic; decks: LibraryDeckOut[] }[] {
  return TOPICS.map((topic) => ({
    topic,
    decks: decks
      .filter((deck) => deck.topic === topic && (level === 'all' || deck.level === level))
      .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)),
  })).filter((section) => section.decks.length > 0)
}
