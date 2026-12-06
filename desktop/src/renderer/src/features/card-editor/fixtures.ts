import type { CardOut, LookupResult } from '@/lib/api-types'
import type { CardFormValues } from './schema'

const DAY = 86_400_000

export const messyFront = "to put up with something you can't change"

export const longExample =
  'She learned to put up with the noise from the street because the flat was close to the office, the rent was fair, and her manager had promised that the team would move to the new building before the end of the year, so it was only a matter of months.'

/** Cut or repeat `seed` to exactly `length` characters. */
function sized(seed: string, length: number): string {
  let text = ''
  while (text.length < length) text += `${seed} `
  return text.slice(0, length).trimEnd()
}

export const newValues: CardFormValues = {
  front: '',
  back: '',
  example: '',
  phonetic: '',
  notes: '',
  audio_url: '',
}

export const filledValues: CardFormValues = {
  front: messyFront,
  back: 'aguentar algo que não dá para mudar',
  example: "I can't put up with the noise any longer.",
  phonetic: '/pʊt ʌp wɪð/',
  notes: 'Informal. Prefira "tolerate" em textos formais.',
  audio_url: '',
}

export const longValues: CardFormValues = {
  front: sized(
    "to put up with something you can't change, even when everyone around you keeps telling you to fight it",
    430,
  ),
  back: sized(
    'aguentar, tolerar ou suportar algo que não dá para mudar, sem reclamar e sem tentar resolver',
    960,
  ),
  example: longExample,
  phonetic: '/pʊt ʌp wɪð/',
  notes: '',
  audio_url: '',
}

export const storedCard: CardOut = {
  id: 42,
  deck_id: 1,
  front: messyFront,
  back: 'aguentar algo que não dá para mudar',
  example: "I can't put up with the noise any longer.",
  phonetic: '/pʊt ʌp wɪð/',
  notes: null,
  audio_url: null,
  state: 'review',
  due: new Date(Date.now() + 4 * DAY + 3_600_000).toISOString(),
  last_review: new Date(Date.now() - 6 * DAY).toISOString(),
  reps: 6,
  lapses: 1,
  stability: 9.4,
  difficulty: 5.1,
  created_at: new Date(Date.now() - 30 * DAY).toISOString(),
  updated_at: new Date(Date.now() - 6 * DAY).toISOString(),
}

export const lookupResult: LookupResult = {
  word: 'bring up',
  phonetic: '/brɪŋ ʌp/',
  audio_url: 'https://api.dictionaryapi.dev/media/pronunciations/en/bring-up-us.mp3',
  translation: 'criar; mencionar',
  source: 'dictionaryapi.dev',
  meanings: [
    {
      part_of_speech: 'verb',
      definitions: [
        {
          definition: 'To raise a subject in conversation.',
          example: 'She brought up the budget in the middle of the stand-up.',
        },
        {
          definition: 'To raise and care for a child until adulthood.',
          example: 'They brought up three children in a small flat.',
        },
        { definition: 'To vomit.', example: null },
      ],
    },
    {
      part_of_speech: 'noun',
      definitions: [
        {
          definition: 'A person’s upbringing.',
          example: 'Her bring-up made her polite with everyone.',
        },
      ],
    },
  ],
}
