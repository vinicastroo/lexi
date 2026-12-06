import { Search, Volume2 } from 'lucide-react'
import { useId, useState, type ComponentProps, type ReactNode, type RefObject } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import {
  Banner,
  Button,
  ErrorState,
  Field,
  IconButton,
  Input,
  Skeleton,
  Textarea,
} from '@/components/ui'
import { cn } from '@/lib/cn'
import type { CardOut, Definition, LookupResult } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'
import { DialogFrame, type DialogFrameKind } from './DialogFrame'
import { CARD_LIMITS, counterFor, type CardFormValues } from './schema'

export type LookupState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'result'; result: LookupResult }
  | { status: 'not_found' | 'offline' | 'failed'; word: string }

export interface CardEditorViewProps {
  form: UseFormReturn<CardFormValues>
  mode: 'new' | 'edit'
  /** `panel` draws the bare panel (state boards). */
  frame?: DialogFrameKind
  /** Edit mode: the card is still loading, or it failed to load. */
  loadStatus?: 'ready' | 'loading' | 'error'
  onRetryLoad?: () => void
  /** Edit mode: the stored card, for the "next review" line. */
  card?: Pick<CardOut, 'due' | 'reps' | 'state'>
  lookup: LookupState
  onLookup: () => void
  onPickDefinition: (definition: Definition) => void
  onDismissLookup: () => void
  /** The front already in the deck (a warning, never blocking). */
  duplicateFront?: string | null
  onListen: () => void
  /** Which save is running: its button shows loading at the same size. */
  submitting?: 'save' | 'saveAndAdd' | null
  /** The API error message when saving failed. Values are kept. */
  saveError?: string | null
  onSave: () => void
  onSaveAndAdd: () => void
  onCancel: () => void
  onReset?: () => void
  onDelete?: () => void
  resetting?: boolean
  deleting?: boolean
  /** Lets the container focus the front after "Save and add another". */
  frontRef?: RefObject<HTMLInputElement | null>
  /** Label of the save-and-add shortcut: "Ctrl+Enter" or "⌘↵". */
  shortcut?: string
}

function InputWithAction({
  action,
  className,
  ...props
}: ComponentProps<typeof Input> & { action: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Input className={cn('min-w-0 flex-1', className)} {...props} />
      {action}
    </div>
  )
}

/** The editor for one card, in every state (PLAN §7.4: pure, no fetching, no router). */
export function CardEditorView({
  form,
  mode,
  frame = 'dialog',
  loadStatus = 'ready',
  onRetryLoad,
  card,
  lookup,
  onLookup,
  onPickDefinition,
  onDismissLookup,
  duplicateFront,
  onListen,
  submitting = null,
  saveError,
  onSave,
  onSaveAndAdd,
  onCancel,
  onReset,
  onDelete,
  resetting,
  deleting,
  frontRef,
  shortcut = 'Ctrl+Enter',
}: CardEditorViewProps) {
  const { t } = useTranslation('card')
  const { t: tc } = useTranslation('common')
  const format = useFormat()
  const describeSchedule = (stored: Pick<CardOut, 'due' | 'reps'>, at: Date): string => {
    if (stored.reps === 0) return t('schedule.new')
    const due = new Date(stored.due)
    const days = (due.getTime() - at.getTime()) / 86_400_000
    const next =
      days >= 1
        ? t('schedule.next', { when: t('schedule.inDays', { count: Math.round(days) }) })
        : due.getTime() <= at.getTime()
          ? t('schedule.dueNow')
          : t('schedule.next', { when: format.relative(due, at) })
    return `${next} · ${t('schedule.reviewed', { count: stored.reps })}`
  }
  const formId = useId()
  const { errors } = form.formState
  const values = useWatch({ control: form.control }) as CardFormValues
  const busy = submitting !== null
  const ready = loadStatus === 'ready'
  const hasFront = values.front.trim().length > 0

  const errorFor = (field: 'front' | 'back' | 'example' | 'phonetic' | 'notes') => {
    const type = errors[field]?.type
    if (!type) return undefined
    if (type === 'too_big') return t('errors.tooLong', { max: CARD_LIMITS[field] })
    return field === 'front' ? t('errors.frontRequired') : t('errors.backRequired')
  }

  const [now] = useState(() => new Date())
  const schedule = mode === 'edit' && card ? describeSchedule(card, now) : undefined

  const footer =
    mode === 'new' ? (
      <>
        <Button variant="ghost" onClick={onCancel}>
          {tc('buttons.cancel')}
        </Button>
        <Button
          variant="secondary"
          kbd={shortcut}
          onClick={onSaveAndAdd}
          loading={submitting === 'saveAndAdd'}
          disabled={busy && submitting !== 'saveAndAdd'}
        >
          {t('buttons.saveAndAdd')}
        </Button>
        <Button
          variant="primary"
          type="submit"
          form={formId}
          loading={submitting === 'save'}
          disabled={busy && submitting !== 'save'}
        >
          {t('buttons.save')}
        </Button>
      </>
    ) : (
      <div className="flex w-full flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={onReset} loading={resetting} disabled={!ready || busy}>
          {t('buttons.reset')}
        </Button>
        <Button
          variant="ghost"
          className="text-danger-text"
          onClick={onDelete}
          loading={deleting}
          disabled={!ready || busy}
        >
          {t('buttons.delete')}
        </Button>
        <span className="ml-auto flex items-center gap-2">
          <Button variant="ghost" onClick={onCancel}>
            {tc('buttons.cancel')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            loading={submitting === 'save'}
            disabled={!ready}
          >
            {t('buttons.save')}
          </Button>
        </span>
      </div>
    )

  return (
    <DialogFrame
      kind={frame}
      size="lg"
      title={t(mode === 'new' ? 'title.new' : 'title.edit')}
      description={mode === 'edit' ? (schedule ?? t('description.edit')) : t('description.new')}
      footer={footer}
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          onSave()
        }}
        className="flex flex-col gap-4 p-1"
      >
        {saveError ? (
          <Banner tone="danger" title={t('saveError.title')}>
            {saveError}. {t('saveError.hint')}
          </Banner>
        ) : null}

        {loadStatus === 'loading' ? <EditorSkeleton /> : null}
        {loadStatus === 'error' ? (
          <ErrorState title={t('loadError.title')} onRetry={onRetryLoad} />
        ) : null}

        {ready ? (
          <>
            <Controller
              control={form.control}
              name="front"
              render={({ field }) => (
                <Field
                  label={t('fields.front.label')}
                  hint={t('fields.front.hint')}
                  error={errorFor('front')}
                  counter={counterFor(field.value, CARD_LIMITS.front)}
                >
                  <InputWithAction
                    {...field}
                    ref={(element) => {
                      field.ref(element)
                      if (frontRef) frontRef.current = element
                    }}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    lang="en"
                    placeholder={t('fields.front.placeholder')}
                    action={
                      <Button
                        variant="secondary"
                        icon={<Search size={16} strokeWidth={1.75} aria-hidden />}
                        onClick={onLookup}
                        loading={lookup.status === 'loading'}
                        disabled={!hasFront}
                      >
                        {t('lookup.button')}
                      </Button>
                    }
                  />
                </Field>
              )}
            />

            {duplicateFront ? (
              <Banner tone="warn" title={t('duplicate', { front: duplicateFront })}>
                {t('duplicateHint')}
              </Banner>
            ) : null}

            <LookupPanel
              lookup={lookup}
              example={values.example}
              onLookup={onLookup}
              onPick={onPickDefinition}
              onDismiss={onDismissLookup}
            />

            <Controller
              control={form.control}
              name="back"
              render={({ field }) => (
                <Field
                  label={t('fields.back.label')}
                  hint={t('fields.back.hint')}
                  error={errorFor('back')}
                  counter={counterFor(field.value, CARD_LIMITS.back)}
                >
                  <Textarea
                    {...field}
                    minRows={1}
                    lang="pt-BR"
                    placeholder={t('fields.back.placeholder')}
                  />
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="example"
              render={({ field }) => (
                <Field
                  label={t('fields.example.label')}
                  optional
                  error={errorFor('example')}
                  counter={counterFor(field.value, CARD_LIMITS.example)}
                >
                  <Textarea {...field} lang="en" placeholder={t('fields.example.placeholder')} />
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="phonetic"
              render={({ field }) => (
                <Field
                  label={t('fields.phonetic.label')}
                  optional
                  error={errorFor('phonetic')}
                  counter={counterFor(field.value, CARD_LIMITS.phonetic)}
                >
                  <InputWithAction
                    {...field}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-phonetic"
                    placeholder={t('fields.phonetic.placeholder')}
                    action={
                      <IconButton
                        label={t('listen')}
                        variant="secondary"
                        onClick={onListen}
                        disabled={!hasFront}
                      >
                        <Volume2 size={18} strokeWidth={1.75} aria-hidden />
                      </IconButton>
                    }
                  />
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="notes"
              render={({ field }) => (
                <Field
                  label={t('fields.notes.label')}
                  optional
                  error={errorFor('notes')}
                  counter={counterFor(field.value, CARD_LIMITS.notes)}
                >
                  <Textarea {...field} placeholder={t('fields.notes.placeholder')} />
                </Field>
              )}
            />
          </>
        ) : null}
      </form>
    </DialogFrame>
  )
}

function EditorSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      {[40, 40, 62, 40, 62].map((height, index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton style={{ height }} />
        </div>
      ))}
    </div>
  )
}

interface LookupPanelProps {
  lookup: LookupState
  example: string
  onLookup: () => void
  onPick: (definition: Definition) => void
  onDismiss: () => void
}

function LookupPanel({ lookup, example, onLookup, onPick, onDismiss }: LookupPanelProps) {
  const { t } = useTranslation('card')
  const { t: tc } = useTranslation('common')

  if (lookup.status === 'not_found') {
    return (
      <Banner tone="info" action={<DismissButton onClick={onDismiss} />}>
        {t('lookup.noEntry', { word: lookup.word })}
      </Banner>
    )
  }
  if (lookup.status === 'offline') {
    return (
      <Banner tone="warn" action={<DismissButton onClick={onDismiss} />}>
        {t('lookup.offline')}
      </Banner>
    )
  }
  if (lookup.status === 'failed') {
    return (
      <Banner
        tone="warn"
        action={
          <Button size="sm" variant="secondary" onClick={onLookup}>
            {tc('buttons.retry')}
          </Button>
        }
      >
        {t('lookup.failed')}
      </Banner>
    )
  }
  if (lookup.status !== 'result') return null

  const { result } = lookup
  const meanings = result.meanings.filter((meaning) => meaning.definitions.length > 0)
  return (
    <section
      aria-label={t('lookup.meaningsTitle', { word: result.word })}
      className="rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-body font-semibold text-fg">
            {t('lookup.meaningsTitle', { word: result.word })}
          </h3>
          <p className="text-small text-fg-muted">
            {result.translation
              ? t('lookup.translation', { translation: result.translation })
              : t('lookup.meaningsHint')}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          {t('lookup.hide')}
        </Button>
      </div>
      <div className="mt-3 flex max-h-40 flex-col gap-3 overflow-y-auto">
        {meanings.map((meaning) => (
          <div key={meaning.part_of_speech} className="flex flex-col gap-0.5">
            <p className="px-2 text-caption font-semibold tracking-wide text-fg-muted uppercase">
              {meaning.part_of_speech}
            </p>
            {meaning.definitions.map((definition) => {
              const picked = !!definition.example && definition.example === example
              return (
                <button
                  key={definition.definition}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => onPick(definition)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-1.5 text-left text-body text-fg transition-colors duration-(--duration-quick) ease-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    picked ? 'bg-tint-selected' : 'hover:bg-tint-hover active:bg-tint-pressed',
                  )}
                >
                  <span className="block">{definition.definition}</span>
                  {definition.example ? (
                    <span className="block text-small text-fg-muted italic">
                      {definition.example}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

function DismissButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation('card')
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      {t('lookup.hide')}
    </Button>
  )
}
