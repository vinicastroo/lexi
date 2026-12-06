/**
 * Contract for the "Generate with AI" dialog (docs/PLAN.md §7.9, states 2.4).
 * Used by Today, Decks and Deck. Stub: the phase B agent that owns
 * `features/ai` implements it.
 */
export interface GenerateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Preselected target deck (the user can change it in the dialog). */
  deckId?: number
  /** Called after cards were added. */
  onAdded?: (result: { deckId: number; count: number }) => void
}

export function GenerateDialog(_props: GenerateDialogProps) {
  return null
}
