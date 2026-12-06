import type { DeckOut, ForecastDay, StatsOverview } from '@/lib/api-types'

export interface TodayPlan {
  /** New cards available today, capped by what's left of the daily allowance. */
  newCards: number
  /** Cards in (re)learning that are due now or within the learn-ahead window. */
  learning: number
  /** Reviews due now. */
  review: number
  /** What "Study now" will show: new + learning + review. */
  total: number
  /** Earliest future due date among all decks, when there is one. */
  nextDueAt: string | null
  /** Decks with something to study, most due first. */
  studyDecks: DeckOut[]
}

/**
 * Adds up the decks into today's plan. `DeckCounts.new` is capped per deck, but the daily
 * allowance is global, so the sum is capped again by `new_cards_per_day − new cards already learned`.
 */
export function buildPlan(
  decks: readonly DeckOut[],
  overview: Pick<StatsOverview, 'today'>,
  newPerDay?: number,
): TodayPlan {
  let review = 0
  let dueNow = 0
  let newAvailable = 0
  let nextDueAt: string | null = null
  for (const deck of decks) {
    const { counts } = deck
    review += counts.review_due
    dueNow += counts.due_now
    newAvailable += counts.new
    if (counts.next_due_at && (!nextDueAt || new Date(counts.next_due_at) < new Date(nextDueAt))) {
      nextDueAt = counts.next_due_at
    }
  }
  const allowance =
    newPerDay === undefined ? Infinity : Math.max(0, newPerDay - overview.today.new_learned)
  const newCards = Math.min(newAvailable, allowance)
  const learning = Math.max(0, dueNow - review)
  const studyDecks = decks
    .filter((deck) => deck.counts.due_now + deck.counts.new > 0)
    .sort(
      (a, b) => b.counts.due_now - a.counts.due_now || b.counts.new - a.counts.new || a.id - b.id,
    )
  return { newCards, learning, review, total: newCards + learning + review, nextDueAt, studyDecks }
}

export type GreetingKey = 'morning' | 'afternoon' | 'evening'

export function greetingFor(hour: number): GreetingKey {
  if (hour < 5) return 'evening'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

/** `GET /stats/forecast?days=2`: [today, tomorrow]. */
export function dueTomorrow(forecast: readonly ForecastDay[] | undefined): number {
  return forecast?.[1]?.due ?? 0
}

/** How many decks fill the "Decks to study" grid before "See all decks". */
export const TODAY_DECK_LIMIT = 6

/** All done: the decks whose next card comes first, so the grid still has somewhere to go. */
export function decksByNextDue(decks: readonly DeckOut[]): DeckOut[] {
  const time = (deck: DeckOut) =>
    deck.counts.next_due_at ? new Date(deck.counts.next_due_at).getTime() : Infinity
  return [...decks].sort((a, b) => time(a) - time(b) || a.id - b.id)
}
