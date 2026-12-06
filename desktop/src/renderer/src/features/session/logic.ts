import type { DeckColor } from '@/lib/domain'
import { DECK_CLASSES, DECK_COLORS } from '@/lib/domain'
import type { SessionSummary, StatsOverview } from '@/lib/api-types'

/** 40% or more Again makes it a tough session. */
export const TOUGH_AGAIN_RATIO = 0.4

export type HeadlineKind = 'nice' | 'flawless' | 'tough' | 'empty'

/** Which headline the session earns. Tough wins over everything; flawless needs at least one answer. */
export function headlineKind(summary: Pick<SessionSummary, 'reviews' | 'again'>): HeadlineKind {
  if (summary.reviews <= 0) return 'empty'
  if (summary.again / summary.reviews >= TOUGH_AGAIN_RATIO) return 'tough'
  if (summary.again === 0) return 'flawless'
  return 'nice'
}

export interface SessionFlags {
  /** The streak went up because of this session (it had no review before it today). */
  streakExtended: boolean
  /** This session is the one that took today past the daily goal. */
  goalReachedNow: boolean
}

/**
 * Compares today's totals with this session: if every review of today belongs to the session,
 * the streak was extended by it; if the goal was out of reach before it, this session reached it.
 */
export function sessionFlags(
  summary: Pick<SessionSummary, 'reviews'>,
  overview: Pick<StatsOverview, 'streak' | 'today'>,
): SessionFlags {
  const before = Math.max(0, overview.today.reviews - summary.reviews)
  return {
    streakExtended: overview.streak.studied_today && overview.streak.current > 0 && before === 0,
    goalReachedNow: overview.today.goal_met && before < overview.today.goal,
  }
}

export interface BurstPiece {
  id: number
  /** Where the piece lands, in px from the mascot's centre. */
  tx: number
  ty: number
  /** Final rotation in degrees. */
  rot: number
  /** Start delay in ms. */
  delay: number
  width: number
  height: number
  /** Index into the colour palette. */
  tone: number
}

/** A deterministic ring of small rounded pieces for the celebration (same every run, so tests and boards agree). */
export function burstPieces(count = 18): BurstPiece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0 : 0.18)
    const radius = 92 + ((i * 37) % 5) * 10
    const dot = i % 3 === 0
    return {
      id: i,
      tx: Math.round(Math.cos(angle) * radius),
      ty: Math.round(Math.sin(angle) * radius * 0.7),
      rot: ((i * 67) % 180) - 90,
      delay: (i % 4) * 45,
      width: dot ? 9 : 6,
      height: dot ? 9 : 16,
      tone: i % 3,
    }
  })
}

/** Class names of the burst colours: the deck's own colour first, then the brand's. */
export function burstPalette(color?: DeckColor): readonly [string, string, string] {
  if (color && DECK_COLORS.includes(color)) {
    return [DECK_CLASSES[color].fill, 'bg-accent', DECK_TEXT_FILL[color]]
  }
  return ['bg-accent', 'bg-streak', 'bg-info-strong']
}

/** The deck's darker tone as a fill (class names written out so Tailwind generates them). */
const DECK_TEXT_FILL: Record<DeckColor, string> = {
  tomato: 'bg-deck-tomato-text',
  tangerine: 'bg-deck-tangerine-text',
  sunflower: 'bg-deck-sunflower-text',
  lime: 'bg-deck-lime-text',
  mint: 'bg-deck-mint-text',
  sky: 'bg-deck-sky-text',
  grape: 'bg-deck-grape-text',
  rose: 'bg-deck-rose-text',
}

/** Reads the router state of /study/done; anything unexpected means "opened directly". */
export interface SessionRouteState {
  since: string
  deckId?: number
  deckColor?: DeckColor
}

export function parseSessionState(state: unknown): SessionRouteState | null {
  if (!state || typeof state !== 'object') return null
  const { since, deckId, deckColor } = state as Record<string, unknown>
  if (typeof since !== 'string' || Number.isNaN(Date.parse(since))) return null
  return {
    since,
    deckId: typeof deckId === 'number' ? deckId : undefined,
    deckColor: DECK_COLORS.find((color) => color === deckColor),
  }
}
