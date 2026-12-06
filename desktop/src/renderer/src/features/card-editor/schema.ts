import { z } from 'zod'
import type { CardCreate, CardOut, CardUpdate, Definition, LookupResult } from '@/lib/api-types'

/** Field limits of the API (CardCreate). */
export const CARD_LIMITS = {
  front: 500,
  back: 1000,
  example: 1000,
  phonetic: 120,
  notes: 2000,
  audio_url: 500,
} as const

/**
 * The editor's form. Messages are not stored here: the view maps the issue type
 * (`too_small` · `too_big`) to translated text, so the schema stays language free.
 */
export const cardFormSchema = z.object({
  front: z.string().trim().min(1).max(CARD_LIMITS.front),
  back: z.string().trim().min(1).max(CARD_LIMITS.back),
  example: z.string().trim().max(CARD_LIMITS.example),
  phonetic: z.string().trim().max(CARD_LIMITS.phonetic),
  notes: z.string().trim().max(CARD_LIMITS.notes),
  /** Recorded pronunciation from the dictionary. Not shown, kept with the card. */
  audio_url: z.string().max(CARD_LIMITS.audio_url),
})

export type CardFormValues = z.infer<typeof cardFormSchema>

export const EMPTY_CARD: CardFormValues = {
  front: '',
  back: '',
  example: '',
  phonetic: '',
  notes: '',
  audio_url: '',
}

export function valuesFromCard(card: CardOut): CardFormValues {
  return {
    front: card.front,
    back: card.back,
    example: card.example ?? '',
    phonetic: card.phonetic ?? '',
    notes: card.notes ?? '',
    audio_url: card.audio_url ?? '',
  }
}

const orNull = (value: string): string | null => (value === '' ? null : value)

export function toCreate(deckId: number, values: CardFormValues): CardCreate {
  return {
    deck_id: deckId,
    front: values.front,
    back: values.back,
    example: orNull(values.example),
    phonetic: orNull(values.phonetic),
    notes: orNull(values.notes),
    audio_url: orNull(values.audio_url),
  }
}

export function toUpdate(values: CardFormValues): CardUpdate {
  return {
    front: values.front,
    back: values.back,
    example: orNull(values.example),
    phonetic: orNull(values.phonetic),
    notes: orNull(values.notes),
    audio_url: orNull(values.audio_url),
  }
}

/**
 * What a dictionary result may fill: only fields that are still empty, so nothing the
 * learner typed is ever overwritten. Returns just the fields to change.
 */
export function lookupFill(
  values: Pick<CardFormValues, 'back' | 'phonetic' | 'audio_url'>,
  result: Pick<LookupResult, 'phonetic' | 'audio_url' | 'translation'>,
): Partial<Pick<CardFormValues, 'back' | 'phonetic' | 'audio_url'>> {
  const fill: Partial<Pick<CardFormValues, 'back' | 'phonetic' | 'audio_url'>> = {}
  const phonetic = result.phonetic?.trim()
  const audio = result.audio_url?.trim()
  const translation = result.translation?.trim()
  if (!values.phonetic.trim() && phonetic) fill.phonetic = phonetic
  if (!values.audio_url.trim() && audio) fill.audio_url = audio
  if (!values.back.trim() && translation) fill.back = translation
  return fill
}

/** The example a picked definition brings, or null when the dictionary has none for it. */
export function exampleOf(definition: Definition): string | null {
  const example = definition.example?.trim()
  return example ? example : null
}

/** How many characters before the limit the counter appears. */
const COUNTER_FROM = 0.8

/** Counter props for a Field: hidden until the text gets close to the limit. */
export function counterFor(value: string, max: number): { value: number; max: number } | undefined {
  return value.length >= max * COUNTER_FROM ? { value: value.length, max } : undefined
}
