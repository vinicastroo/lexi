/**
 * TanStack Query keys, shared by every feature (contract: docs/PLAN.md §7.3).
 * Invalidate by prefix: qk.decks.all, qk.study.all, qk.stats.all.
 */
export const qk = {
  health: ['health'] as const,
  settings: ['settings'] as const,
  library: (lang: string) => ['library', lang] as const,
  decks: {
    all: ['decks'] as const,
    list: () => ['decks', 'list'] as const,
    detail: (deckId: number) => ['decks', 'detail', deckId] as const,
    cards: (deckId: number, params: Record<string, unknown>) =>
      ['decks', 'cards', deckId, params] as const,
  },
  cards: {
    detail: (cardId: number) => ['decks', 'card', cardId] as const,
  },
  study: {
    all: ['study'] as const,
    next: (deckId?: number) => ['study', 'next', deckId ?? 'all'] as const,
  },
  stats: {
    all: ['stats'] as const,
    overview: () => ['stats', 'overview'] as const,
    activity: (days: number) => ['stats', 'activity', days] as const,
    forecast: (days: number) => ['stats', 'forecast', days] as const,
    hardest: (limit: number) => ['stats', 'hardest', limit] as const,
    session: (since: string, deckId?: number) =>
      ['stats', 'session', since, deckId ?? 'all'] as const,
  },
  lookup: (word: string) => ['lookup', word.toLowerCase()] as const,
}
