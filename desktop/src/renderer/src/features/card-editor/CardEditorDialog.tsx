import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog, Dialog, toast } from '@/components/ui'
import { useSettingsQuery } from '@/features/settings/queries'
import { errorCode, errorMessage } from '@/i18n/errors'
import { useHotkeys } from '@/lib/hotkeys'
import type { CardOut, Definition } from '@/lib/api-types'
import { getRuntime } from '@/lib/runtime'
import { playPronunciation } from '@/lib/tts'
import { CardEditorView, type LookupState } from './CardEditorView'
import {
  useCardQuery,
  useDeleteCard,
  useDuplicateQuery,
  useLookup,
  useResetCard,
  useRestoreCard,
  useSaveCard,
} from './queries'
import {
  cardFormSchema,
  EMPTY_CARD,
  exampleOf,
  lookupFill,
  valuesFromCard,
  type CardFormValues,
} from './schema'
import { useDebouncedValue } from './use-debounced-value'

/**
 * Contract for the card editor dialog (docs/PLAN.md §7.9, states 2.3).
 * Used by Deck (2.2), Today/Decks (add card) and Study (E to edit).
 */
export interface CardEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Deck a new card goes to; also the deck of the edited card. */
  deckId: number
  /** When set, edit this card instead of creating a new one. */
  cardId?: number
  /** Called after a successful save with the saved card. */
  onSaved?: (card: CardOut) => void
  /** Called after the card was deleted from the editor. */
  onDeleted?: (cardId: number) => void
}

/**
 * Every time the dialog opens it gets a fresh session (empty form, no leftovers), and it
 * stays mounted while it closes so the exit animation plays.
 */
export function CardEditorDialog(props: CardEditorDialogProps) {
  const [session, setSession] = useState({ open: props.open, id: 0 })
  if (session.open !== props.open) {
    setSession({ open: props.open, id: session.id + (props.open ? 1 : 0) })
  }
  return <CardEditorSession key={session.id} {...props} />
}

type Confirm = 'discard' | 'reset' | null

function lookupFailure(error: unknown, word: string): LookupState {
  const code = errorCode(error)
  if (code === 'not_found') return { status: 'not_found', word }
  if (code === 'offline' || code === 'network') return { status: 'offline', word }
  return { status: 'failed', word }
}

function CardEditorSession({
  open,
  onOpenChange,
  deckId,
  cardId,
  onSaved,
  onDeleted,
}: CardEditorDialogProps) {
  const { t } = useTranslation('card')
  const { t: tc } = useTranslation('common')
  const isEdit = cardId !== undefined

  const cardQuery = useCardQuery(cardId, open && isEdit)
  const stored = cardQuery.data
  const storedValues = useMemo(() => (stored ? valuesFromCard(stored) : undefined), [stored])
  const form = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: EMPTY_CARD,
    values: storedValues,
    resetOptions: { keepDirtyValues: true },
  })
  const { isDirty } = form.formState
  const front = useWatch({ control: form.control, name: 'front' })
  const audioUrl = useWatch({ control: form.control, name: 'audio_url' })

  const [lookup, setLookup] = useState<LookupState>({ status: 'idle' })
  const [saveError, setSaveError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState<'save' | 'saveAndAdd' | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const lookupRun = useRef(0)
  const frontRef = useRef<HTMLInputElement>(null)

  const lookupMutation = useLookup()
  const saveMutation = useSaveCard()
  const resetMutation = useResetCard()
  const deleteMutation = useDeleteCard()
  const restoreMutation = useRestoreCard()
  const voice = useSettingsQuery((settings) => ({
    voiceURI: settings.tts_voice,
    rate: settings.tts_rate,
  })).data

  const debouncedFront = useDebouncedValue(front, 400)
  const duplicate = useDuplicateQuery(deckId, debouncedFront, open && debouncedFront === front)
  const duplicateFront =
    duplicate.data?.exists && duplicate.data.card_id !== cardId && debouncedFront === front
      ? front.trim()
      : null

  const loadStatus = !isEdit ? 'ready' : stored ? 'ready' : cardQuery.isError ? 'error' : 'loading'

  const requestClose = useCallback(() => {
    if (submitting) return
    if (isDirty) setConfirm('discard')
    else onOpenChange(false)
  }, [submitting, isDirty, onOpenChange])

  const save = useCallback(
    (kind: 'save' | 'saveAndAdd') =>
      form.handleSubmit(async (values) => {
        if (submitting) return
        setSubmitting(kind)
        setSaveError(null)
        try {
          const card = await saveMutation.mutateAsync({ deckId, cardId, values })
          toast.success(t(isEdit ? 'toast.saved' : 'toast.added'))
          onSaved?.(card)
          if (kind === 'saveAndAdd' && !isEdit) {
            form.reset(EMPTY_CARD, { keepDirtyValues: false })
            setLookup({ status: 'idle' })
            // After the reset, so the cleared form is ready to type in.
            queueMicrotask(() => frontRef.current?.focus())
          } else {
            onOpenChange(false)
          }
        } catch (error) {
          setSaveError(errorMessage(tc, error))
        } finally {
          setSubmitting(null)
        }
      })(),
    [form, submitting, saveMutation, deckId, cardId, isEdit, t, tc, onSaved, onOpenChange],
  )

  const runLookup = useCallback(async () => {
    const word = form.getValues('front').trim()
    if (!word) return
    const run = ++lookupRun.current
    setLookup({ status: 'loading' })
    try {
      const result = await lookupMutation.mutateAsync(word)
      if (run !== lookupRun.current) return
      setLookup({ status: 'result', result })
      // Only empty fields are filled: what the learner typed is never overwritten.
      const fill = lookupFill(form.getValues(), result)
      for (const [field, value] of Object.entries(fill) as [keyof CardFormValues, string][]) {
        form.setValue(field, value, { shouldDirty: true })
      }
    } catch (error) {
      if (run === lookupRun.current) setLookup(lookupFailure(error, word))
    }
  }, [form, lookupMutation])

  const pickDefinition = useCallback(
    (definition: Definition) => {
      const example = exampleOf(definition)
      if (example) form.setValue('example', example, { shouldDirty: true })
    },
    [form],
  )

  const listen = useCallback(() => {
    void playPronunciation({
      audioUrl: audioUrl || null,
      text: form.getValues('front'),
      voiceURI: voice?.voiceURI,
      rate: voice?.rate,
    })
  }, [audioUrl, form, voice])

  const undoDelete = useCallback(
    (id: number) => {
      restoreMutation.mutate(id, {
        onError: () => toast.error(t('toast.undoFailed')),
      })
    },
    [restoreMutation, t],
  )

  const deleteCard = useCallback(async () => {
    if (cardId === undefined) return
    try {
      await deleteMutation.mutateAsync(cardId)
      toast.success(t('toast.deleted'), {
        action: { label: tc('buttons.undo'), onClick: () => undoDelete(cardId) },
      })
      onDeleted?.(cardId)
      onOpenChange(false)
    } catch {
      toast.error(t('toast.deleteFailed'))
    }
  }, [cardId, deleteMutation, t, tc, undoDelete, onDeleted, onOpenChange])

  const resetProgress = useCallback(async () => {
    if (cardId === undefined) return
    try {
      await resetMutation.mutateAsync(cardId)
      toast.success(t('toast.resetDone'))
    } catch {
      toast.error(t('toast.resetFailed'))
    } finally {
      setConfirm(null)
    }
  }, [cardId, resetMutation, t])

  useHotkeys(
    {
      'mod+enter': {
        handler: () => void save(isEdit ? 'save' : 'saveAndAdd'),
        allowInInput: true,
      },
    },
    { enabled: open && confirm === null && loadStatus === 'ready' },
  )

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <CardEditorView
          form={form}
          mode={isEdit ? 'edit' : 'new'}
          loadStatus={loadStatus}
          onRetryLoad={() => void cardQuery.refetch()}
          card={stored}
          lookup={lookup}
          onLookup={() => void runLookup()}
          onPickDefinition={pickDefinition}
          onDismissLookup={() => setLookup({ status: 'idle' })}
          duplicateFront={duplicateFront}
          onListen={listen}
          submitting={submitting}
          saveError={saveError}
          onSave={() => void save('save')}
          onSaveAndAdd={() => void save('saveAndAdd')}
          onCancel={requestClose}
          onReset={() => setConfirm('reset')}
          onDelete={() => void deleteCard()}
          deleting={deleteMutation.isPending}
          frontRef={frontRef}
          shortcut={getRuntime().platform === 'darwin' ? '⌘↵' : 'Ctrl+Enter'}
        />
      </Dialog>
      <ConfirmDialog
        open={confirm === 'discard'}
        onOpenChange={(next) => !next && setConfirm(null)}
        danger
        title={t('discard.title')}
        description={t('discard.body')}
        cancelLabel={t('discard.keep')}
        confirmLabel={t('discard.confirm')}
        onConfirm={() => {
          setConfirm(null)
          onOpenChange(false)
        }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        onOpenChange={(next) => !next && setConfirm(null)}
        danger
        loading={resetMutation.isPending}
        title={t('reset.title')}
        description={t('reset.body', { front: stored?.front ?? '' })}
        confirmLabel={t('reset.confirm')}
        onConfirm={() => void resetProgress()}
      />
    </>
  )
}
