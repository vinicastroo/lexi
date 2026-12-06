import { describe, expect, it } from 'vitest'
import {
  cardFormSchema,
  counterFor,
  EMPTY_CARD,
  exampleOf,
  lookupFill,
  toCreate,
  toUpdate,
  valuesFromCard,
} from './schema'
import { storedCard } from './fixtures'

describe('cardFormSchema', () => {
  it('requires a front and a meaning, trimmed', () => {
    const result = cardFormSchema.safeParse({ ...EMPTY_CARD, front: '   ', back: '' })
    expect(result.success).toBe(false)
    const fields = result.error?.issues.map((issue) => issue.path[0])
    expect(fields).toEqual(['front', 'back'])
  })

  it('caps every field at the API limits', () => {
    const result = cardFormSchema.safeParse({
      front: 'a'.repeat(501),
      back: 'b'.repeat(1001),
      example: 'c'.repeat(1001),
      phonetic: 'd'.repeat(121),
      notes: 'e'.repeat(2001),
      audio_url: 'f'.repeat(501),
    })
    expect(result.error?.issues.map((issue) => issue.code)).toEqual(Array(6).fill('too_big'))
  })

  it('accepts a minimal card and trims its text', () => {
    const result = cardFormSchema.parse({ ...EMPTY_CARD, front: ' bring up ', back: ' mencionar ' })
    expect(result.front).toBe('bring up')
    expect(result.back).toBe('mencionar')
  })
})

describe('payloads', () => {
  const values = { ...EMPTY_CARD, front: 'bring up', back: 'mencionar', notes: 'phrasal verb' }

  it('turns empty optional fields into null on create', () => {
    expect(toCreate(7, values)).toEqual({
      deck_id: 7,
      front: 'bring up',
      back: 'mencionar',
      example: null,
      phonetic: null,
      notes: 'phrasal verb',
      audio_url: null,
    })
  })

  it('sends the same fields on update, without the deck', () => {
    expect(toUpdate(values)).toEqual({
      front: 'bring up',
      back: 'mencionar',
      example: null,
      phonetic: null,
      notes: 'phrasal verb',
      audio_url: null,
    })
  })

  it('fills the form from a stored card, nulls as empty text', () => {
    expect(valuesFromCard({ ...storedCard, notes: null, audio_url: null })).toMatchObject({
      front: storedCard.front,
      notes: '',
      audio_url: '',
    })
  })
})

describe('lookupFill', () => {
  const result = { phonetic: '/brɪŋ ʌp/', audio_url: 'https://x/a.mp3', translation: 'criar' }

  it('fills the fields that are empty', () => {
    expect(lookupFill({ back: '', phonetic: '', audio_url: '' }, result)).toEqual({
      back: 'criar',
      phonetic: '/brɪŋ ʌp/',
      audio_url: 'https://x/a.mp3',
    })
  })

  it('never overwrites what the learner typed', () => {
    expect(lookupFill({ back: 'meu', phonetic: '/x/', audio_url: 'u' }, result)).toEqual({})
  })

  it('treats blanks as empty and skips what the dictionary does not have', () => {
    expect(
      lookupFill(
        { back: '  ', phonetic: '', audio_url: '' },
        { phonetic: null, audio_url: ' ', translation: null },
      ),
    ).toEqual({})
    expect(
      lookupFill({ back: ' ', phonetic: '', audio_url: '' }, { ...result, phonetic: null }),
    ).toEqual({ back: 'criar', audio_url: 'https://x/a.mp3' })
  })
})

describe('small helpers', () => {
  it('exampleOf returns the example or null', () => {
    expect(exampleOf({ definition: 'd', example: ' Hello. ' })).toBe('Hello.')
    expect(exampleOf({ definition: 'd', example: null })).toBeNull()
    expect(exampleOf({ definition: 'd', example: '  ' })).toBeNull()
  })

  it('counterFor shows only near the limit', () => {
    expect(counterFor('a'.repeat(100), 500)).toBeUndefined()
    expect(counterFor('a'.repeat(400), 500)).toEqual({ value: 400, max: 500 })
    expect(counterFor('a'.repeat(501), 500)).toEqual({ value: 501, max: 500 })
  })
})
