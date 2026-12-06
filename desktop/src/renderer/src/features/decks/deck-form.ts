import { z } from 'zod'
import type { DeckCreate, DeckOut, DeckUpdate } from '@/lib/api-types'
import { COVER_KEYS, DECK_COLORS, LEVELS, TOPICS } from '@/lib/domain'

export const DECK_NAME_MAX = 80
export const DECK_DESCRIPTION_MAX = 280

/** Messages are keys of `decks:form.errors`, translated where they're shown. */
export const deckFormSchema = z.object({
  name: z.string().trim().min(1, 'nameRequired').max(DECK_NAME_MAX, 'nameTooLong'),
  description: z.string().trim().max(DECK_DESCRIPTION_MAX, 'descriptionTooLong'),
  /** '' means "none": the deck has no environment. */
  topic: z.union([z.enum(TOPICS), z.literal('')]),
  level: z.union([z.enum(LEVELS), z.literal('')]),
  cover: z.enum(COVER_KEYS),
  color: z.enum(DECK_COLORS),
})

export type DeckFormValues = z.infer<typeof deckFormSchema>

export const DEFAULT_DECK_FORM: DeckFormValues = {
  name: '',
  description: '',
  topic: '',
  level: '',
  cover: 'books',
  color: 'grape',
}

export function formValuesFromDeck(deck: DeckOut): DeckFormValues {
  return {
    name: deck.name,
    description: deck.description ?? '',
    topic: deck.topic ?? '',
    level: deck.level ?? '',
    cover: deck.cover,
    color: deck.color,
  }
}

export function toDeckCreate(values: DeckFormValues): DeckCreate {
  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
    topic: values.topic || null,
    level: values.level || null,
    cover: values.cover,
    color: values.color,
  }
}

export function toDeckUpdate(values: DeckFormValues): DeckUpdate {
  return toDeckCreate(values)
}
