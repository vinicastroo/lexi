import type { CardOut } from '@/lib/api-types'

/**
 * Contract for the card editor dialog (docs/PLAN.md §7.9, states 2.3).
 * Used by Deck (2.2), Today/Decks (add card) and Study (E to edit).
 * Stub: the phase B agent that owns `features/card-editor` implements it.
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

export function CardEditorDialog(_props: CardEditorDialogProps) {
  return null
}
