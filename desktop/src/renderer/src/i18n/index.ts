import i18next, { type i18n as I18n, type Resource } from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { Lang } from '../lib/format'

export const LANGUAGES: readonly Lang[] = ['en', 'pt-BR']
export const NAMESPACES = [
  'common',
  'app',
  'today',
  'decks',
  'library',
  'deck',
  'card',
  'ai',
  'study',
  'session',
  'stats',
  'settings',
] as const
export type Namespace = (typeof NAMESPACES)[number]
export const DEFAULT_NS: Namespace = 'common'
export const FALLBACK_LANGUAGE: Lang = 'en'

const modules = import.meta.glob<Record<string, unknown>>('./locales/*/*.json', {
  eager: true,
  import: 'default',
})

/** `./locales/pt-BR/common.json` -> { 'pt-BR': { common: {...} } } */
export function buildResources(files: Record<string, Record<string, unknown>>): Resource {
  const resources: Resource = {}
  for (const [path, content] of Object.entries(files)) {
    const match = /\/locales\/([^/]+)\/([^/]+)\.json$/.exec(path)
    if (!match) continue
    const [, lang, ns] = match as unknown as [string, string, string]
    ;(resources[lang] ??= {})[ns] = content
  }
  return resources
}

export const resources = buildResources(modules)

/** Initialises i18next once (bundled resources: ready synchronously). Safe to call again to switch language. */
export function initI18n(lang: Lang = FALLBACK_LANGUAGE): I18n {
  if (i18next.isInitialized) {
    if (i18next.language !== lang) void i18next.changeLanguage(lang)
    return i18next
  }
  void i18next.use(initReactI18next).init({
    resources,
    lng: lang,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...LANGUAGES],
    ns: [...NAMESPACES],
    defaultNS: DEFAULT_NS,
    interpolation: { escapeValue: false }, // React escapes
    returnNull: false,
    initAsync: false,
  })
  return i18next
}

export function setLanguage(lang: Lang): void {
  if (i18next.language !== lang) void i18next.changeLanguage(lang)
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}

export { i18next }
