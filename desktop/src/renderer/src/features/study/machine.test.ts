import { describe, expect, it } from 'vitest'
import { CARD_REVIEW, COUNTS, FRONT_NEW, makeCard, makeNext, NOTHING_DUE } from './fixtures'
import { hasFinished, initialState, studyReducer, type StudyState } from './machine'

const START = '2026-12-06T15:00:00.000Z'

function ready(state = initialState(START)): StudyState {
  return studyReducer(state, { type: 'loaded', data: makeNext(CARD_REVIEW), now: 1_000 })
}

describe('study state machine', () => {
  it('starts loading with nothing answered', () => {
    const state = initialState(START)
    expect(state).toMatchObject({ phase: 'loading', data: null, answered: 0, startedAt: START })
  })

  it('front → back → answer → next', () => {
    let state = ready()
    expect(state).toMatchObject({ phase: 'ready', flipped: false, shownAt: 1_000 })

    state = studyReducer(state, { type: 'flip' })
    expect(state.flipped).toBe(true)

    state = studyReducer(state, { type: 'answerStarted', rating: 3 })
    expect(state.saving).toBe(3)
    expect(state.data?.card).toBe(CARD_REVIEW) // the card stays while it saves

    state = studyReducer(state, { type: 'answerSaved' })
    expect(state).toMatchObject({ answered: 1, saving: 3 })
    expect(state.history).toEqual([CARD_REVIEW])

    state = studyReducer(state, { type: 'loaded', data: makeNext(FRONT_NEW), now: 5_000 })
    expect(state).toMatchObject({ flipped: false, saving: null, shownAt: 5_000, answered: 1 })
    expect(state.data?.card).toBe(FRONT_NEW)
  })

  it('cannot flip or answer before it is ready, or answer before the flip', () => {
    const loading = initialState(START)
    expect(studyReducer(loading, { type: 'flip' })).toBe(loading)

    const front = ready()
    expect(studyReducer(front, { type: 'answerStarted', rating: 3 })).toBe(front)

    const empty = studyReducer(loading, { type: 'loaded', data: NOTHING_DUE, now: 1 })
    expect(studyReducer(empty, { type: 'flip' })).toBe(empty)
  })

  it('ignores a second answer while one is saving, and a second flip', () => {
    let state = studyReducer(ready(), { type: 'flip' })
    expect(studyReducer(state, { type: 'flip' })).toBe(state)
    state = studyReducer(state, { type: 'answerStarted', rating: 2 })
    expect(studyReducer(state, { type: 'answerStarted', rating: 4 })).toBe(state)
  })

  it('a failed save keeps the card and the back, ready to try again', () => {
    let state = studyReducer(ready(), { type: 'flip' })
    state = studyReducer(state, { type: 'answerStarted', rating: 1 })
    state = studyReducer(state, { type: 'answerFailed' })
    expect(state).toMatchObject({ saving: null, flipped: true, answered: 0, phase: 'ready' })
    expect(state.data?.card).toBe(CARD_REVIEW)
  })

  it('answerSaved without a pending answer does nothing', () => {
    const state = ready()
    expect(studyReducer(state, { type: 'answerSaved' })).toBe(state)
  })

  it('a failed load shows the error, and retry goes back to loading', () => {
    let state = studyReducer(initialState(START), { type: 'loadFailed' })
    expect(state.phase).toBe('error')
    state = studyReducer(state, { type: 'retry' })
    expect(state.phase).toBe('loading')
  })

  it('undo brings the last card back, unflipped, and takes one answer off', () => {
    let state = studyReducer(ready(), { type: 'flip' })
    state = studyReducer(state, { type: 'answerStarted', rating: 3 })
    state = studyReducer(state, { type: 'answerSaved' })
    state = studyReducer(state, { type: 'loaded', data: makeNext(FRONT_NEW, COUNTS), now: 2_000 })

    const restored = makeCard({ ...CARD_REVIEW.card, lapses: 0 })
    state = studyReducer(state, { type: 'undone', card: restored, now: 9_000 })

    expect(state.data?.card?.card).toBe(restored)
    expect(state.data?.card?.intervals).toBe(CARD_REVIEW.intervals)
    expect(state).toMatchObject({ flipped: false, answered: 0, shownAt: 9_000, history: [] })
    expect(state.data?.counts.review).toBe(COUNTS.review + 1)
  })

  it('undo with nothing in the history leaves the state alone', () => {
    const state = ready()
    expect(studyReducer(state, { type: 'undone', card: makeCard(), now: 1 })).toBe(state)
  })

  it('an edit updates the card on screen and in the history', () => {
    let state = studyReducer(ready(), { type: 'flip' })
    state = studyReducer(state, { type: 'answerStarted', rating: 3 })
    state = studyReducer(state, { type: 'answerSaved' })
    state = studyReducer(state, { type: 'loaded', data: makeNext(CARD_REVIEW), now: 3 })

    const edited = makeCard({ ...CARD_REVIEW.card, back: 'esgotar; acabar' })
    state = studyReducer(state, { type: 'edited', card: edited })
    expect(state.data?.card?.card.back).toBe('esgotar; acabar')
    expect(state.history[0]?.card.back).toBe('esgotar; acabar')
    expect(state.data?.card?.intervals).toBe(CARD_REVIEW.intervals)
  })

  it('an edit before anything loaded is ignored; on an empty queue it keeps card null', () => {
    const loading = initialState(START)
    expect(studyReducer(loading, { type: 'edited', card: makeCard() })).toBe(loading)
    const empty = studyReducer(loading, { type: 'loaded', data: NOTHING_DUE, now: 1 })
    expect(studyReducer(empty, { type: 'edited', card: makeCard() }).data?.card).toBeNull()
  })

  it('has finished only when the queue ran out after at least one answer', () => {
    let state = studyReducer(initialState(START), { type: 'loaded', data: NOTHING_DUE, now: 1 })
    expect(hasFinished(state)).toBe(false) // opened with nothing due

    state = studyReducer(ready(), { type: 'flip' })
    state = studyReducer(state, { type: 'answerStarted', rating: 3 })
    state = studyReducer(state, { type: 'answerSaved' })
    state = studyReducer(state, { type: 'loaded', data: NOTHING_DUE, now: 2 })
    expect(hasFinished(state)).toBe(true)
  })
})
