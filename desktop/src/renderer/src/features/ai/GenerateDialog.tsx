import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Dialog, toast } from '@/components/ui'
import { useSettingsQuery } from '@/features/settings/queries'
import { useHotkeys } from '@/lib/hotkeys'
import type { GenerateOut, Level } from '@/lib/api-types'
import { getRuntime } from '@/lib/runtime'
import {
  aiErrorCode,
  blockReason,
  COUNT_DEFAULT,
  defaultSelection,
  parseCount,
  SLOW_AFTER_MS,
  toDrafts,
  type AiErrorCode,
} from './generate'
import { GenerateView, type GeneratePhase } from './GenerateView'
import { useAddCards, useDecksQuery, useGenerateCards } from './queries'

/**
 * Contract for the "Generate with AI" dialog (docs/PLAN.md §7.9, states 2.4).
 * Used by Today, Decks and Deck.
 */
export interface GenerateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Preselected target deck (the user can change it in the dialog). */
  deckId?: number
  /** Called after cards were added. */
  onAdded?: (result: { deckId: number; count: number }) => void
}

/** A fresh session on every open (empty form, no old result); stays mounted while it closes. */
export function GenerateDialog(props: GenerateDialogProps) {
  const [session, setSession] = useState({ open: props.open, id: 0 })
  if (session.open !== props.open) {
    setSession({ open: props.open, id: session.id + (props.open ? 1 : 0) })
  }
  return <GenerateSession key={session.id} {...props} />
}

function GenerateSession({ open, onOpenChange, deckId, onAdded }: GenerateDialogProps) {
  const { t } = useTranslation('ai')
  const { t: tc } = useTranslation('common')
  const navigate = useNavigate()

  const settings = useSettingsQuery()
  const decksQuery = useDecksQuery()
  const generateMutation = useGenerateCards()
  const addMutation = useAddCards()

  const [text, setText] = useState('')
  const [deckPick, setDeckPick] = useState<number | null>(null)
  const [levelPick, setLevelPick] = useState<Level | null>(null)
  const [count, setCount] = useState(String(COUNT_DEFAULT))

  const [phase, setPhase] = useState<GeneratePhase>('form')
  const [error, setError] = useState<AiErrorCode | 'unknown' | null>(null)
  const [result, setResult] = useState<GenerateOut | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set())
  const [addFailed, setAddFailed] = useState(false)
  const [run, setRun] = useState(0)
  const [slowRun, setSlowRun] = useState(-1)
  const controller = useRef<AbortController | null>(null)

  // Deck: what the user picked, else the one this dialog was opened for, else the first.
  const decks = decksQuery.data ?? []
  const deckIdValue = deckPick ?? deckId ?? decks[0]?.id ?? null
  const deck = decks.find((candidate) => candidate.id === deckIdValue)
  // Level: what the user picked, else the deck's, else the one in Settings.
  const level: Level = levelPick ?? deck?.level ?? settings.data?.level ?? 'intermediate'
  const values = { text, deckId: deckIdValue, count, level }
  const noApiKey = settings.data?.ai?.has_api_key === false

  useEffect(() => {
    if (phase !== 'generating') return
    const id = setTimeout(() => setSlowRun(run), SLOW_AFTER_MS)
    return () => clearTimeout(id)
  }, [phase, run])

  useEffect(() => {
    if (!open) controller.current?.abort()
  }, [open])

  const generate = useCallback(async () => {
    const requested = parseCount(count)
    if (blockReason(values) !== null || requested === null || deckIdValue === null) return
    const abort = new AbortController()
    controller.current = abort
    setRun((current) => current + 1)
    setError(null)
    setPhase('generating')
    try {
      const output = await generateMutation.mutateAsync({
        input: { text: text.trim(), deck_id: deckIdValue, count: requested, level },
        signal: abort.signal,
      })
      if (abort.signal.aborted) return
      setResult(output)
      setSelected(defaultSelection(output.cards))
      setAddFailed(false)
      setPhase('result')
    } catch (failure) {
      if (abort.signal.aborted) return
      setError(aiErrorCode(failure))
      setPhase('form')
    }
    // `values` is derived from the state listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, text, deckIdValue, level, generateMutation])

  const stop = useCallback(() => {
    controller.current?.abort()
    setPhase('form')
  }, [])

  const close = useCallback(() => {
    controller.current?.abort()
    onOpenChange(false)
  }, [onOpenChange])

  const add = useCallback(async () => {
    if (!result || deckIdValue === null) return
    const cards = toDrafts(result.cards, selected)
    setAddFailed(false)
    try {
      await addMutation.mutateAsync({ deckId: deckIdValue, cards })
      toast.success(t('toast.added', { count: cards.length, deck: deck?.name ?? '' }))
      onAdded?.({ deckId: deckIdValue, count: cards.length })
      onOpenChange(false)
    } catch {
      setAddFailed(true)
    }
  }, [result, deckIdValue, selected, addMutation, t, deck, onAdded, onOpenChange])

  const toggle = useCallback((index: number) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }, [])

  useHotkeys(
    { 'mod+enter': { handler: () => void generate(), allowInInput: true } },
    { enabled: open && phase === 'form' && !noApiKey },
  )

  const errorText = error
    ? error === 'unknown'
      ? tc('errors.unknown')
      : t(`errors.${error}`)
    : undefined

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <GenerateView
        phase={phase}
        noApiKey={noApiKey}
        values={values}
        onChange={(patch) => {
          if (patch.text !== undefined) setText(patch.text)
          if (patch.deckId !== undefined) setDeckPick(patch.deckId)
          if (patch.level !== undefined) setLevelPick(patch.level)
          if (patch.count !== undefined) setCount(patch.count)
        }}
        decks={{
          status: decksQuery.isError ? 'error' : decksQuery.isPending ? 'loading' : 'ready',
          items: decks,
        }}
        error={error}
        errorText={errorText}
        onGenerate={() => void generate()}
        onClose={close}
        onOpenSettings={() => {
          close()
          void navigate('/settings')
        }}
        onStop={stop}
        slow={slowRun === run && phase === 'generating'}
        result={result ? { cards: result.cards, requested: result.requested } : undefined}
        selected={selected}
        onToggle={toggle}
        onSelectAll={() => setSelected(new Set(result?.cards.map((_, index) => index)))}
        onSelectNone={() => setSelected(new Set())}
        onBack={() => setPhase('form')}
        onAdd={() => void add()}
        adding={addMutation.isPending}
        addFailed={addFailed}
        shortcut={getRuntime().platform === 'darwin' ? '⌘↵' : 'Ctrl+Enter'}
      />
    </Dialog>
  )
}
