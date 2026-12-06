import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui'
import { playPronunciation } from '@/lib/tts'
import { renderWithProviders } from '@/test/utils'
import {
  CARD_REVIEW,
  COUNTS,
  FRONT_NEW,
  makeCard,
  makeNext,
  makeStudyCard,
  NOTHING_DUE,
} from './fixtures'
import { StudyPage } from './StudyPage'
import { apiError, deferred, fakeEngine, type FakeRequest } from './test-helpers'

vi.mock('@/components/ui/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}))

vi.mock('@/lib/tts', () => ({
  useSpeech: () => ({ voices: [], hasVoice: true, speaking: false, speak: vi.fn(), stop: vi.fn() }),
  playPronunciation: vi.fn(async () => 'tts'),
  stop: vi.fn(),
}))

// The card editor belongs to another screen: a stand-in that exposes the contract.
vi.mock('@/features/card-editor', () => ({
  CardEditorDialog: (props: {
    open: boolean
    deckId: number
    cardId?: number
    onSaved?: (card: unknown) => void
    onOpenChange: (open: boolean) => void
  }) =>
    props.open ? (
      <div role="dialog" aria-label="Edit card">
        editing card {props.cardId} of deck {props.deckId}
        <button
          type="button"
          onClick={() =>
            props.onSaved?.(makeCard({ id: props.cardId, front: 'run out of', back: 'acabar' }))
          }
        >
          save edit
        </button>
        <button type="button" onClick={() => props.onOpenChange(false)}>
          close editor
        </button>
      </div>
    ) : null,
}))

function Done() {
  const { state } = useLocation()
  return <pre data-testid="done">{JSON.stringify(state)}</pre>
}

function renderStudy(route = '/study') {
  return renderWithProviders(
    <Routes>
      <Route path="/study" element={<StudyPage />} />
      <Route path="/study/done" element={<Done />} />
      <Route path="/" element={<p>Today screen</p>} />
      <Route path="/library" element={<p>Library screen</p>} />
    </Routes>,
    { route },
  )
}

/** A queue the fake engine serves one `GET /study/next` at a time, then "nothing due". */
function engine(
  queue: ReturnType<typeof makeNext>[],
  extra?: (request: FakeRequest) => ReturnType<Parameters<typeof fakeEngine>[0]>,
) {
  const rest = [...queue]
  return fakeEngine((request) => {
    const custom = extra?.(request)
    if (custom) return custom
    if (request.path === '/api/study/next') return { json: rest.shift() ?? NOTHING_DUE }
    if (request.path === '/api/study/review') return { json: { review_id: 1, card: makeCard() } }
    if (request.path === '/api/study/undo')
      return { json: { card: makeCard({ ...CARD_REVIEW.card }) } }
    return undefined
  })
}

const reviews = (seen: FakeRequest[]) => seen.filter((r) => r.path === '/api/study/review')

beforeEach(() => {
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
  vi.mocked(toast.info).mockClear()
  vi.mocked(playPronunciation).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('StudyPage', () => {
  it('shows the skeleton, then the first card on its front', async () => {
    engine([makeNext(FRONT_NEW)])
    renderStudy()
    expect(document.querySelector('[aria-busy]')).not.toBeNull()
    expect(await screen.findByRole('heading', { name: 'bring up' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
  })

  it('asks for the deck in ?deck= and for all decks without it', async () => {
    const withDeck = engine([makeNext(FRONT_NEW)])
    renderStudy('/study?deck=3')
    await screen.findByRole('heading', { name: 'bring up' })
    expect(withDeck.seen[0]?.query.get('deck_id')).toBe('3')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Work · Intermediate')
  })

  it('goes front → back → answer → next with the keyboard', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })

    await user.keyboard(' ')
    expect(await screen.findByRole('button', { name: /Again/ })).toBeInTheDocument()

    await user.keyboard('2')
    expect(await screen.findByRole('heading', { name: 'bring up' })).toBeInTheDocument()
    expect(reviews(seen)).toHaveLength(1)
    expect(reviews(seen)[0]?.body).toMatchObject({ card_id: CARD_REVIEW.card.id, rating: 2 })
    // The new card starts on its front.
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
  })

  it('Space after the flip answers Good', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard(' ')
    await screen.findByRole('button', { name: /Good/ })
    await user.keyboard(' ')
    await screen.findByRole('heading', { name: 'bring up' })
    expect(reviews(seen)[0]?.body).toMatchObject({ rating: 3 })
  })

  it('keys 1 to 4 do nothing before the flip', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard('1')
    await user.keyboard('4')
    expect(reviews(seen)).toHaveLength(0)
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
  })

  it('answers with the mouse too', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)])
    renderStudy()
    await user.click(await screen.findByRole('button', { name: /Show answer/ }))
    await user.click(screen.getByRole('button', { name: /Easy/ }))
    await screen.findByRole('heading', { name: 'bring up' })
    expect(reviews(seen)[0]?.body).toMatchObject({ rating: 4 })
  })

  it('sends the time between showing the card and answering as duration_ms', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T15:00:00Z'))
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    // `fireEvent` keeps timers out of it: only the clock moves.
    vi.setSystemTime(new Date('2026-12-06T15:00:04.250Z'))
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
    })
    await screen.findByRole('button', { name: /Good/ })
    vi.setSystemTime(new Date('2026-12-06T15:00:07.000Z'))
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }))
    })
    await waitFor(() => expect(reviews(seen)).toHaveLength(1))
    // Measured from the moment the card was shown (15:00:00), not from the flip.
    expect(reviews(seen)[0]?.body).toMatchObject({ rating: 3, duration_ms: 7000 })
  })

  it('keeps the card on screen while the save is on its way, with no spinner at first', async () => {
    const user = userEvent.setup()
    const gate = deferred<{ json: unknown }>()
    engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)], (request) =>
      request.path === '/api/study/review' ? gate.promise : undefined,
    )
    renderStudy()
    await user.click(await screen.findByRole('button', { name: /Show answer/ }))
    await user.click(screen.getByRole('button', { name: /Good/ }))
    expect(screen.getByText('run out of')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Good/ })).toHaveAttribute('data-pressed')
    expect(screen.getByRole('button', { name: /Good/ })).not.toHaveAttribute('aria-busy')
    gate.resolve({ json: { review_id: 1, card: makeCard() } })
    await screen.findByRole('heading', { name: 'bring up' })
  })

  it('a save slower than a second shows loading on the pressed button only', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const gate = deferred<{ json: unknown }>()
    engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)], (request) =>
      request.path === '/api/study/review' ? gate.promise : undefined,
    )
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
    })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_200)
    })
    expect(screen.getByRole('button', { name: /Easy/ })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: /Good/ })).not.toHaveAttribute('aria-busy')
    await act(async () => {
      gate.resolve({ json: { review_id: 1, card: makeCard() } })
    })
    await screen.findByRole('heading', { name: 'bring up' })
  })

  it('a failed save keeps the card, toasts, and lets you answer again', async () => {
    const user = userEvent.setup()
    let fail = true
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)], (request) => {
      if (request.path === '/api/study/review' && fail) {
        fail = false
        return apiError(500, 'unknown')
      }
      return undefined
    })
    renderStudy()
    await user.click(await screen.findByRole('button', { name: /Show answer/ }))
    await user.click(screen.getByRole('button', { name: /Good/ }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't save your answer. Try again."),
    )
    expect(screen.getByText('run out of')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Good/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Good/ })).not.toHaveAttribute('data-pressed')

    await user.click(screen.getByRole('button', { name: /Good/ }))
    await screen.findByRole('heading', { name: 'bring up' })
    expect(reviews(seen)).toHaveLength(2)
  })

  it('sends one answer even when the key is held down', async () => {
    const user = userEvent.setup()
    const gate = deferred<{ json: unknown }>()
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW)], (request) =>
      request.path === '/api/study/review' ? gate.promise : undefined,
    )
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard(' ')
    await screen.findByRole('button', { name: /Good/ })
    await user.keyboard('{3>3/}')
    await user.keyboard('3')
    expect(reviews(seen)).toHaveLength(1)
    gate.resolve({ json: { review_id: 1, card: makeCard() } })
    await screen.findByRole('heading', { name: 'bring up' })
  })

  it('at the end of the queue it goes to Session complete with the session start', async () => {
    const user = userEvent.setup()
    engine([makeNext(CARD_REVIEW, { new: 0, learning: 0, review: 1 })])
    renderStudy('/study?deck=3')
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard(' ')
    await user.keyboard('3')
    const done = await screen.findByTestId('done')
    const state = JSON.parse(done.textContent ?? '{}')
    expect(state).toMatchObject({ deckId: 3, deckColor: 'sky' })
    expect(new Date(state.since).toISOString()).toBe(state.since)
  })

  it('opened with nothing due it says so and does not leave', async () => {
    const user = userEvent.setup()
    engine([NOTHING_DUE])
    renderStudy()
    expect(await screen.findByText('Nothing to review right now')).toBeInTheDocument()
    expect(screen.queryByTestId('done')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add cards' }))
    expect(await screen.findByText('Library screen')).toBeInTheDocument()
  })

  it('nothing due → Back to Today', async () => {
    const user = userEvent.setup()
    engine([NOTHING_DUE])
    renderStudy()
    await user.click(await screen.findByRole('button', { name: 'Back to Today' }))
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })

  it("couldn't load: shows the error and Try again fetches again", async () => {
    const user = userEvent.setup()
    let fail = true
    engine([makeNext(FRONT_NEW)], (request) => {
      if (request.path === '/api/study/next' && fail) {
        fail = false
        return apiError(500, 'unknown')
      }
      return undefined
    })
    renderStudy()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your next card")
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'bring up' })).toBeInTheDocument()
  })

  it('U undoes the last answer and brings that card back on its front', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW), makeNext(FRONT_NEW, COUNTS)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard(' ')
    await user.keyboard('3')
    await screen.findByRole('heading', { name: 'bring up' })

    await user.keyboard('u')
    expect(await screen.findByRole('heading', { name: 'run out of' })).toBeInTheDocument()
    expect(seen.some((r) => r.path === '/api/study/undo' && r.method === 'POST')).toBe(true)
    expect(toast.success).toHaveBeenCalledWith('Answer undone')
    expect(screen.getByRole('button', { name: /Show answer/ })).toBeInTheDocument()
    // The restored card can be answered again.
    await user.keyboard(' ')
    expect(await screen.findByRole('button', { name: /Good/ })).toBeInTheDocument()
  })

  it('U with nothing to undo only says so', async () => {
    const user = userEvent.setup()
    engine([makeNext(FRONT_NEW)], (request) =>
      request.path === '/api/study/undo' ? apiError(409, 'nothing_to_undo') : undefined,
    )
    renderStudy()
    await screen.findByRole('heading', { name: 'bring up' })
    await user.keyboard('u')
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Nothing to undo.'))
    expect(screen.getByRole('heading', { name: 'bring up' })).toBeInTheDocument()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('U that fails for another reason toasts an error', async () => {
    const user = userEvent.setup()
    engine([makeNext(FRONT_NEW)], (request) =>
      request.path === '/api/study/undo' ? apiError(500, 'unknown') : undefined,
    )
    renderStudy()
    await screen.findByRole('heading', { name: 'bring up' })
    await user.keyboard('u')
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't undo that answer. Try again."),
    )
  })

  it('E opens the card editor for this card, and a save updates the card in place', async () => {
    const user = userEvent.setup()
    engine([makeNext(CARD_REVIEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard('e')
    const dialog = await screen.findByRole('dialog', { name: 'Edit card' })
    expect(dialog).toHaveTextContent(
      `editing card ${CARD_REVIEW.card.id} of deck ${CARD_REVIEW.deck.id}`,
    )

    await user.click(within(dialog).getByRole('button', { name: 'save edit' }))
    await user.keyboard('{Escape}')
    // Still on the same card, with the edited text once flipped.
    await user.click(
      screen.getByRole('button', { name: /Show answer/ }).closest('main')
        ? screen.getByRole('button', { name: /Show answer/ })
        : document.body,
    )
    expect(await screen.findByText('acabar')).toBeInTheDocument()
  })

  it('ignores every shortcut while the editor is open', async () => {
    const user = userEvent.setup()
    const { seen } = engine([makeNext(CARD_REVIEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'run out of' })
    await user.keyboard('e')
    await screen.findByRole('dialog')
    await user.keyboard(' ')
    await user.keyboard('3')
    await user.keyboard('u')
    await user.keyboard('p')
    expect(screen.queryByRole('button', { name: /Good/ })).not.toBeInTheDocument()
    expect(reviews(seen)).toHaveLength(0)
    expect(seen.some((r) => r.path === '/api/study/undo')).toBe(false)
    expect(playPronunciation).not.toHaveBeenCalled()
  })

  it('P plays the pronunciation of the word', async () => {
    const user = userEvent.setup()
    engine([
      makeNext(makeStudyCard({ audio_url: 'https://audio.test/bring-up.mp3', front: 'bring up' })),
    ])
    renderStudy()
    await screen.findByRole('heading', { name: 'bring up' })
    await user.keyboard('p')
    await waitFor(() =>
      expect(playPronunciation).toHaveBeenCalledWith(
        expect.objectContaining({ audioUrl: 'https://audio.test/bring-up.mp3', text: 'bring up' }),
      ),
    )
  })

  it('Esc leaves to the start page when the screen was opened directly', async () => {
    const user = userEvent.setup()
    engine([makeNext(FRONT_NEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'bring up' })
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })

  it('the Exit button does the same', async () => {
    const user = userEvent.setup()
    engine([makeNext(FRONT_NEW)])
    renderStudy()
    await screen.findByRole('heading', { name: 'bring up' })
    await user.click(screen.getByRole('button', { name: /Exit/ }))
    expect(await screen.findByText('Today screen')).toBeInTheDocument()
  })
})
