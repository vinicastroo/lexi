import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/components/ui'
import { errorMessage } from '@/i18n/errors'
import type { DeckOut } from '@/lib/api-types'
import { formValuesFromDeck, toDeckCreate, toDeckUpdate, type DeckFormValues } from './deck-form'
import { DeckFormDialog } from './DeckFormDialog'
import { useCreateDeck, useUpdateDeck } from './queries'

export interface NewDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this deck instead of creating one. */
  deck?: DeckOut
  /** After a successful save, with the saved deck. */
  onSaved?: (deck: DeckOut) => void
}

/** The "New deck" dialog (and "Edit deck" when `deck` is given): form, API calls and toast. */
export function NewDeckDialog({ open, onOpenChange, deck, onSaved }: NewDeckDialogProps) {
  const { t } = useTranslation('decks')
  const { t: tc } = useTranslation('common')
  const create = useCreateDeck()
  const update = useUpdateDeck(deck?.id ?? 0)
  const [error, setError] = useState<string | null>(null)
  const saving = create.isPending || update.isPending

  const handleOpenChange = (next: boolean) => {
    if (!next) setError(null)
    onOpenChange(next)
  }

  const handleSubmit = (values: DeckFormValues) => {
    setError(null)
    const callbacks = {
      onSuccess: (saved: DeckOut) => {
        toast.success(t(deck ? 'toast.updated' : 'toast.created', { name: saved.name }))
        handleOpenChange(false)
        onSaved?.(saved)
      },
      onError: (failure: unknown) => setError(errorMessage(tc, failure)),
    }
    if (deck) update.mutate(toDeckUpdate(values), callbacks)
    else create.mutate(toDeckCreate(values), callbacks)
  }

  return (
    <DeckFormDialog
      open={open}
      onOpenChange={handleOpenChange}
      mode={deck ? 'edit' : 'create'}
      initialValues={deck ? formValuesFromDeck(deck) : undefined}
      previewCounts={
        deck
          ? {
              total: deck.counts.total,
              due: deck.counts.due_now,
              new: deck.counts.new,
              mastery: deck.counts.total > 0 ? deck.counts.mature / deck.counts.total : 0,
            }
          : undefined
      }
      saving={saving}
      errorMessage={error}
      onSubmit={handleSubmit}
    />
  )
}
