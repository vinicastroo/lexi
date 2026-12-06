import { describe, expect, it } from 'vitest'
import { ApiError } from '../lib/api'
import {
  buildResources,
  FALLBACK_LANGUAGE,
  i18next,
  initI18n,
  LANGUAGES,
  NAMESPACES,
  resources,
  setLanguage,
} from './index'
import { errorCode, errorMessage } from './errors'

type Tree = { [key: string]: Tree | string }

/** Flattens nested JSON to dotted keys, collapsing plural suffixes so en and pt-BR can differ in forms. */
function keys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string'
      ? [path.replace(/_(zero|one|two|few|many|other)$/, '')]
      : keys(value, path)
  })
}

describe('resources', () => {
  it('has every namespace in both languages', () => {
    for (const lang of LANGUAGES) {
      for (const ns of NAMESPACES) {
        expect(resources[lang]?.[ns], `${lang}/${ns}`).toBeDefined()
      }
    }
  })

  it('keeps en and pt-BR keys in sync, namespace by namespace', () => {
    for (const ns of NAMESPACES) {
      const en = new Set(keys(resources.en![ns] as Tree))
      const pt = new Set(keys(resources['pt-BR']![ns] as Tree))
      expect(
        [...en].filter((k) => !pt.has(k)),
        `missing in pt-BR/${ns}`,
      ).toEqual([])
      expect(
        [...pt].filter((k) => !en.has(k)),
        `missing in en/${ns}`,
      ).toEqual([])
    }
  })

  it('has an English line for every API error code', () => {
    const codes = [
      'unauthorized',
      'not_found',
      'deck_not_found',
      'card_not_found',
      'already_installed',
      'nothing_to_undo',
      'no_api_key',
      'invalid_api_key',
      'busy',
      'offline',
      'billing',
      'bad_output',
      'upstream_error',
      'invalid_csv',
      'file_too_large',
    ]
    const errors = (resources.en!.common as { errors: Record<string, string> }).errors
    for (const code of codes) expect(errors[code], code).toBeTruthy()
  })

  it('builds resources from glob paths and ignores strangers', () => {
    expect(
      buildResources({
        './locales/en/common.json': { a: 1 },
        './locales/pt-BR/app.json': { b: 2 },
        './other.json': {},
      }),
    ).toEqual({
      en: { common: { a: 1 } },
      'pt-BR': { app: { b: 2 } },
    })
  })
})

describe('i18n runtime', () => {
  it('initialises with English and a fallback', () => {
    initI18n('en')
    expect(i18next.isInitialized).toBe(true)
    expect(FALLBACK_LANGUAGE).toBe('en')
    expect(i18next.t('common:buttons.save')).toBe('Save')
  })

  it('switches to Portuguese and updates <html lang>', () => {
    setLanguage('pt-BR')
    expect(i18next.t('common:buttons.save')).toBe('Salvar')
    expect(document.documentElement.lang).toBe('pt-BR')
    initI18n('en')
    expect(i18next.language).toBe('en')
  })

  it('pluralises with _one/_other and formats numbers by language', () => {
    expect(i18next.t('common:units.card', { count: 1 })).toBe('1 card')
    expect(i18next.t('common:units.card', { count: 1234 })).toBe('1,234 cards')
    setLanguage('pt-BR')
    expect(i18next.t('common:units.day', { count: 1 })).toBe('1 dia')
    expect(i18next.t('common:units.day', { count: 5 })).toBe('5 dias')
    expect(i18next.t('common:units.card', { count: 1234 })).toBe('1.234 cards')
  })

  it('falls back to English for a missing key', () => {
    i18next.addResource('en', 'common', 'onlyEnglish', 'Only here')
    setLanguage('pt-BR')
    expect(i18next.t('common:onlyEnglish' as never)).toBe('Only here')
  })
})

describe('error messages', () => {
  it('maps API codes to translated lines', () => {
    const t = i18next.getFixedT('en', 'common')
    expect(errorMessage(t, new ApiError(503, 'offline', 'x'))).toBe(
      "You're offline. This needs the internet.",
    )
    expect(errorMessage(t, new ApiError(400, 'no_api_key', 'x'))).toMatch(/Claude API key/)
    expect(errorCode(new ApiError(500, 'something_new', 'x'))).toBe('unknown')
    expect(errorCode(new ApiError(422, 'validation', 'x'))).toBe('validation')
    expect(errorCode(new TypeError('Failed to fetch'))).toBe('network')
    expect(errorCode('boom')).toBe('unknown')
    const pt = i18next.getFixedT('pt-BR', 'common')
    expect(errorMessage(pt, new ApiError(503, 'busy', 'x'))).toBe(
      'O Claude está ocupado agora. Tente de novo em um minuto.',
    )
  })
})
