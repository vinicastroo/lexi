/**
 * Types for typed translation keys: English is the source of truth. Every
 * `t('ns:key')` call is checked against these files (declaration merging below).
 */
import type ai from './locales/en/ai.json'
import type app from './locales/en/app.json'
import type card from './locales/en/card.json'
import type common from './locales/en/common.json'
import type deck from './locales/en/deck.json'
import type decks from './locales/en/decks.json'
import type library from './locales/en/library.json'
import type session from './locales/en/session.json'
import type settings from './locales/en/settings.json'
import type stats from './locales/en/stats.json'
import type study from './locales/en/study.json'
import type today from './locales/en/today.json'

export interface Resources {
  common: typeof common
  app: typeof app
  today: typeof today
  decks: typeof decks
  library: typeof library
  deck: typeof deck
  card: typeof card
  ai: typeof ai
  study: typeof study
  session: typeof session
  stats: typeof stats
  settings: typeof settings
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: Resources
  }
}
