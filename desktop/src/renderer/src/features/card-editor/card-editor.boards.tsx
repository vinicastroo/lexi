/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/ui'
import type { Board } from '@/boards/types'
import { CardEditorView, type CardEditorViewProps } from './CardEditorView'
import { filledValues, longValues, lookupResult, newValues, storedCard } from './fixtures'
import { cardFormSchema, type CardFormValues } from './schema'

const noop = () => undefined

interface EditorBoardProps extends Partial<Omit<CardEditorViewProps, 'form'>> {
  values: CardFormValues
  /** Run validation on mount, to show the field errors. */
  validate?: boolean
}

function EditorBoard({ values, validate, ...props }: EditorBoardProps) {
  const form = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: values,
  })
  useEffect(() => {
    if (validate) void form.trigger()
  }, [form, validate])
  return (
    <CardEditorView
      form={form}
      mode="new"
      frame="panel"
      lookup={{ status: 'idle' }}
      onLookup={noop}
      onPickDefinition={noop}
      onDismissLookup={noop}
      onListen={noop}
      onSave={noop}
      onSaveAndAdd={noop}
      onCancel={noop}
      {...props}
    />
  )
}

function ConfirmBoard({ kind }: { kind: 'discard' | 'reset' }) {
  const { t } = useTranslation('card')
  return kind === 'discard' ? (
    <ConfirmDialog
      open
      onOpenChange={noop}
      danger
      title={t('discard.title')}
      description={t('discard.body')}
      cancelLabel={t('discard.keep')}
      confirmLabel={t('discard.confirm')}
      onConfirm={noop}
    />
  ) : (
    <ConfirmDialog
      open
      onOpenChange={noop}
      danger
      title={t('reset.title')}
      description={t('reset.body', { front: storedCard.front })}
      confirmLabel={t('reset.confirm')}
      onConfirm={noop}
    />
  )
}

const section = '2.3 · Card editor'

function board(slug: string, state: string, render: () => React.ReactNode): Board {
  return {
    id: `2.3-card-editor-${slug}`,
    title: `2.3 · Card editor · ${state}`,
    section,
    layout: 'dialog',
    render,
  }
}

export const boards: Board[] = [
  board('new', 'new', () => <EditorBoard values={newValues} />),
  board('edit', 'edit', () => (
    <EditorBoard
      values={filledValues}
      mode="edit"
      card={storedCard}
      onReset={noop}
      onDelete={noop}
    />
  )),
  board('very-long-text', 'very long text', () => <EditorBoard values={longValues} />),
  board('duplicate', 'duplicate front', () => (
    <EditorBoard
      values={{ ...filledValues, example: '', phonetic: '' }}
      duplicateFront="bring up"
    />
  )),
  board('lookup-loading', 'look up loading', () => (
    <EditorBoard values={{ ...newValues, front: 'bring up' }} lookup={{ status: 'loading' }} />
  )),
  board('lookup-result', 'look up result', () => (
    <EditorBoard
      values={{
        ...newValues,
        front: 'bring up',
        back: 'criar; mencionar',
        phonetic: '/brɪŋ ʌp/',
        example: 'She brought up the budget in the middle of the stand-up.',
      }}
      lookup={{ status: 'result', result: lookupResult }}
    />
  )),
  board('lookup-no-entry', 'look up no entry', () => (
    <EditorBoard
      values={{ ...newValues, front: 'gonna' }}
      lookup={{ status: 'not_found', word: 'gonna' }}
    />
  )),
  board('lookup-offline', 'look up offline', () => (
    <EditorBoard
      values={{ ...newValues, front: 'bring up' }}
      lookup={{ status: 'offline', word: 'bring up' }}
    />
  )),
  board('lookup-failed', 'look up failed', () => (
    <EditorBoard
      values={{ ...newValues, front: 'bring up' }}
      lookup={{ status: 'failed', word: 'bring up' }}
    />
  )),
  board('saving', 'saving', () => <EditorBoard values={filledValues} submitting="save" />),
  board('save-error', "couldn't save", () => (
    <EditorBoard values={filledValues} saveError="Couldn't reach Lexi's engine. Try again." />
  )),
  board('validation', 'validation', () => <EditorBoard values={newValues} validate />),
  board('edit-loading', 'edit loading', () => (
    <EditorBoard values={newValues} mode="edit" loadStatus="loading" />
  )),
  board('edit-load-error', "edit couldn't load", () => (
    <EditorBoard values={newValues} mode="edit" loadStatus="error" onRetryLoad={noop} />
  )),
  board('discard-changes', 'discard changes', () => <ConfirmBoard kind="discard" />),
  board('reset-progress', 'reset progress', () => <ConfirmBoard kind="reset" />),
]
