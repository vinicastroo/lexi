/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local helpers */
import { useEffect } from 'react'
import { toast } from '@/components/ui'
import type { Board } from '@/boards/types'
import {
  CARD_LONG,
  CARD_MINIMAL,
  CARD_REVIEW,
  COUNTS,
  FRONT_NEW,
  makeNext,
  NOTHING_DUE,
  NOW,
} from './fixtures'
import { StudyView, type StudyViewProps } from './StudyView'

const noop = () => undefined

const BASE: StudyViewProps = {
  status: 'ready',
  data: makeNext(FRONT_NEW),
  deckName: 'Work · Intermediate',
  flipped: false,
  answered: 9,
  canListen: true,
  now: NOW,
  onExit: noop,
  onFlip: noop,
  onAnswer: noop,
  onUndo: noop,
  onEdit: noop,
  onListen: noop,
  onRetry: noop,
  onBackToToday: noop,
  onAddCards: noop,
}

/** Fires a toast the moment the board opens (the toast is not part of the view). */
function WithToast({
  kind,
  message,
  children,
}: {
  kind: 'error' | 'success'
  message: string
  children: React.ReactNode
}) {
  useEffect(() => {
    const id = toast[kind](message)
    return () => {
      toast.dismiss(id)
    }
  }, [kind, message])
  return <>{children}</>
}

const SECTION = '3.1 · Study'

function board(
  id: string,
  state: string,
  props: Partial<StudyViewProps>,
  wrap?: Board['render'],
): Board {
  return {
    id: `3.1-study-${id}`,
    title: `3.1 · Study · ${state}`,
    section: SECTION,
    layout: 'full',
    render: wrap ?? (() => <StudyView {...BASE} {...props} />),
  }
}

export const boards: Board[] = [
  board('front', 'front', {}),
  board('back', 'back', { data: makeNext(CARD_REVIEW), flipped: true }),
  board('very-long-text', 'very long text', {
    data: makeNext(CARD_LONG, { new: 1234, learning: 12, review: 4321 }),
    flipped: true,
    answered: 120,
    deckName: CARD_LONG.deck.name,
  }),
  board('very-long-front', 'very long front', {
    data: makeNext(CARD_LONG),
    flipped: false,
    deckName: CARD_LONG.deck.name,
  }),
  board('missing-optional', 'missing optional', { data: makeNext(CARD_MINIMAL), flipped: true }),
  board('nothing-due', 'nothing due', { data: NOTHING_DUE, answered: 0 }),
  board('all-decks', 'all decks', { deckName: null, data: makeNext(CARD_REVIEW) }),
  board('first-load', 'first load', {
    status: 'loading',
    data: null,
    deckName: undefined,
    answered: 0,
  }),
  board('load-failed', "couldn't load", { status: 'error', data: null, answered: 3 }),
  board(
    'save-failed',
    "answer didn't save",
    { data: makeNext(CARD_REVIEW, COUNTS), flipped: true },
    () => (
      <WithToast kind="error" message="Couldn't save your answer. Try again.">
        <StudyView {...BASE} data={makeNext(CARD_REVIEW)} flipped />
      </WithToast>
    ),
  ),
  board('slow-save', 'slow save', {
    data: makeNext(CARD_REVIEW),
    flipped: true,
    savingRating: 3,
    slowSaving: true,
  }),
  board('audio-playing', 'audio playing', { listening: true }),
  board('no-voice', 'no English voice', { canListen: false }),
  board('undone', 'answer undone', { data: makeNext(CARD_REVIEW), answered: 8 }, () => (
    <WithToast kind="success" message="Answer undone">
      <StudyView {...BASE} data={makeNext(CARD_REVIEW)} answered={8} />
    </WithToast>
  )),
]
