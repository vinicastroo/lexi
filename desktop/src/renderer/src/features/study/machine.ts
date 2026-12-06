import type { CardOut, Rating, StudyCard, StudyNext } from '@/lib/api-types'
import { bumpCounts } from './logic'

/**
 * The study session as a state machine (front → back → answer → next). Pure: the page
 * feeds it the clock (`now`) and the results of the engine calls.
 */
export interface StudyState {
  /** `loading` also covers the wait for the next card after an answer. */
  phase: 'loading' | 'error' | 'ready'
  /** The card on screen (`card: null` = nothing due). Kept while the next one loads. */
  data: StudyNext | null
  flipped: boolean
  /** When the current card was shown (ms since epoch). Starts the duration measure. */
  shownAt: number
  /** The rating being saved, from the moment of the press until the next card arrives. */
  saving: Rating | null
  /** Answers given this session (an undo takes one back). */
  answered: number
  /** Answered cards, most recent last: what U brings back. */
  history: StudyCard[]
  /** ISO time the session started: Session complete reads the stats since then. */
  startedAt: string
}

export type StudyAction =
  | { type: 'loaded'; data: StudyNext; now: number }
  | { type: 'loadFailed' }
  | { type: 'retry' }
  | { type: 'flip' }
  | { type: 'answerStarted'; rating: Rating }
  | { type: 'answerFailed' }
  | { type: 'answerSaved' }
  | { type: 'undone'; card: CardOut; now: number }
  | { type: 'edited'; card: CardOut }

export function initialState(startedAt: string): StudyState {
  return {
    phase: 'loading',
    data: null,
    flipped: false,
    shownAt: 0,
    saving: null,
    answered: 0,
    history: [],
    startedAt,
  }
}

function replaceCard(item: StudyCard, card: CardOut): StudyCard {
  return item.card.id === card.id ? { ...item, card } : item
}

export function studyReducer(state: StudyState, action: StudyAction): StudyState {
  switch (action.type) {
    case 'loaded':
      return {
        ...state,
        phase: 'ready',
        data: action.data,
        flipped: false,
        shownAt: action.now,
        saving: null,
      }
    case 'loadFailed':
      return { ...state, phase: 'error', saving: null }
    case 'retry':
      return { ...state, phase: 'loading' }
    case 'flip':
      if (state.phase !== 'ready' || !state.data?.card || state.flipped) return state
      return { ...state, flipped: true }
    case 'answerStarted':
      if (!state.flipped || !state.data?.card || state.saving) return state
      return { ...state, saving: action.rating }
    case 'answerFailed':
      return { ...state, saving: null }
    case 'answerSaved': {
      const card = state.data?.card
      if (!card || !state.saving) return state
      return { ...state, answered: state.answered + 1, history: [...state.history, card] }
    }
    case 'undone': {
      const previous = state.history.at(-1)
      if (!previous || !state.data) return state
      const restored: StudyCard = { ...previous, card: action.card }
      return {
        ...state,
        phase: 'ready',
        data: {
          ...state.data,
          card: restored,
          counts: bumpCounts(state.data.counts, action.card),
          next_due_at: null,
        },
        flipped: false,
        shownAt: action.now,
        saving: null,
        answered: Math.max(0, state.answered - 1),
        history: state.history.slice(0, -1),
      }
    }
    case 'edited':
      if (!state.data) return state
      return {
        ...state,
        data: {
          ...state.data,
          card: state.data.card ? replaceCard(state.data.card, action.card) : null,
        },
        history: state.history.map((item) => replaceCard(item, action.card)),
      }
  }
}

/** Has the queue run out after at least one answer? Time to show Session complete. */
export function hasFinished(state: StudyState): boolean {
  return (
    state.phase === 'ready' && state.data !== null && state.data.card === null && state.answered > 0
  )
}
