import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { toast } from '@/components/ui'
import { CardEditorDialog } from '@/features/card-editor'
import { ApiError } from '@/lib/api'
import type { Rating } from '@/lib/api-types'
import { useHotkeys } from '@/lib/hotkeys'
import { playPronunciation, stop as stopSpeech, useSpeech } from '@/lib/tts'
import { useDelayedFlag } from './hooks'
import { elapsedMs, parseDeckParam, SLOW_SAVE_MS } from './logic'
import { hasFinished, initialState, studyReducer } from './machine'
import { useReviewMutation, useStudyLoader, useUndoMutation } from './queries'
import { StudyView } from './StudyView'

/** 3.1 Study (route /study, full screen, `?deck=<id>` optional). */
export function StudyPage() {
  const { t } = useTranslation('study')
  const { t: tc } = useTranslation('common')
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const deckId = parseDeckParam(params.get('deck'))

  const [state, dispatch] = useReducer(studyReducer, undefined, () =>
    initialState(new Date().toISOString()),
  )
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  })
  /** True while an answer or an undo is on its way: a second key press must not send another. */
  const busy = useRef(false)
  const [editing, setEditing] = useState(false)
  const [listening, setListening] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const load = useStudyLoader(deckId)
  const review = useReviewMutation()
  const undo = useUndoMutation()
  const speech = useSpeech()

  const loadNext = useCallback(async () => {
    try {
      const data = await load()
      dispatch({ type: 'loaded', data, now: Date.now() })
      setNow(new Date())
    } catch {
      dispatch({ type: 'loadFailed' })
    }
  }, [load])

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (cancelled) return
        dispatch({ type: 'loaded', data, now: Date.now() })
        setNow(new Date())
      },
      () => {
        if (!cancelled) dispatch({ type: 'loadFailed' })
      },
    )
    return () => {
      cancelled = true
      stopSpeech()
    }
  }, [load])

  const finished = hasFinished(state)
  const doneState = useMemo(
    () => ({
      since: state.startedAt,
      deckId,
      deckColor: state.history.at(-1)?.deck.color,
    }),
    [state.startedAt, state.history, deckId],
  )
  useEffect(() => {
    if (finished) void navigate('/study/done', { replace: true, state: doneState })
  }, [finished, navigate, doneState])

  const current = state.data?.card ?? null
  const slowSaving = useDelayedFlag(state.saving !== null, SLOW_SAVE_MS)
  const canListen = Boolean(current?.card.audio_url) || speech.hasVoice

  const exit = useCallback(() => {
    if (location.key === 'default') void navigate('/')
    else void navigate(-1)
  }, [location.key, navigate])

  const flip = useCallback(() => dispatch({ type: 'flip' }), [])

  const answer = useCallback(
    async (rating: Rating) => {
      const snapshot = stateRef.current
      const item = snapshot.data?.card
      if (!item || !snapshot.flipped || snapshot.saving || busy.current) return
      busy.current = true
      const duration = elapsedMs(snapshot.shownAt, Date.now())
      dispatch({ type: 'answerStarted', rating })
      try {
        await review.mutateAsync({ card_id: item.card.id, rating, duration_ms: duration })
      } catch {
        dispatch({ type: 'answerFailed' })
        toast.error(t('toasts.saveFailed'))
        busy.current = false
        return
      }
      dispatch({ type: 'answerSaved' })
      await loadNext()
      busy.current = false
    },
    [review, loadNext, t],
  )

  const undoAnswer = useCallback(async () => {
    const snapshot = stateRef.current
    if (snapshot.saving || snapshot.phase === 'loading' || busy.current) return
    busy.current = true
    try {
      const result = await undo.mutateAsync()
      if (stateRef.current.history.length > 0) {
        dispatch({ type: 'undone', card: result.card, now: Date.now() })
        setNow(new Date())
      } else {
        await loadNext()
      }
      toast.success(t('toasts.undone'))
    } catch (error) {
      if (error instanceof ApiError && error.code === 'nothing_to_undo') {
        toast.info(tc('errors.nothing_to_undo'))
      } else {
        toast.error(t('toasts.undoFailed'))
      }
    } finally {
      busy.current = false
    }
  }, [undo, loadNext, t, tc])

  const listen = useCallback(() => {
    const item = stateRef.current.data?.card
    if (!item || listening) return
    setListening(true)
    void playPronunciation({
      audioUrl: item.card.audio_url,
      text: item.card.front,
      onEnd: () => setListening(false),
    }).then((how) => {
      if (how === 'none') setListening(false)
    })
  }, [listening])

  const edit = useCallback(() => {
    if (stateRef.current.data?.card) setEditing(true)
  }, [])

  const retry = useCallback(() => {
    dispatch({ type: 'retry' })
    void loadNext()
  }, [loadNext])

  const answerKey = (rating: Rating) => (event: KeyboardEvent) => {
    if (!event.repeat) void answer(rating)
  }
  useHotkeys(
    {
      space: (event) => {
        if (event.repeat) return
        if (stateRef.current.flipped) void answer(3)
        else flip()
      },
      '1': answerKey(1),
      '2': answerKey(2),
      '3': answerKey(3),
      '4': answerKey(4),
      p: listen,
      e: edit,
      u: () => void undoAnswer(),
      escape: exit,
    },
    { enabled: !editing },
  )

  const showing = finished ? 'loading' : state.phase
  const deckName =
    deckId === undefined ? null : (current?.deck.name ?? state.history.at(-1)?.deck.name)

  return (
    <>
      <StudyView
        status={showing}
        data={state.data}
        deckName={deckName}
        flipped={state.flipped}
        answered={state.answered}
        savingRating={state.saving}
        slowSaving={slowSaving}
        canListen={canListen}
        listening={listening}
        now={now}
        onExit={exit}
        onFlip={flip}
        onAnswer={(rating) => void answer(rating)}
        onUndo={() => void undoAnswer()}
        onEdit={edit}
        onListen={listen}
        onRetry={retry}
        onBackToToday={() => void navigate('/')}
        onAddCards={() => void navigate('/library')}
      />
      {current ? (
        <CardEditorDialog
          open={editing}
          onOpenChange={setEditing}
          deckId={current.deck.id}
          cardId={current.card.id}
          onSaved={(card) => dispatch({ type: 'edited', card })}
        />
      ) : null}
    </>
  )
}
