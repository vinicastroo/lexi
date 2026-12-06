import { describe, expect, it } from 'vitest'
import enSession from '@/i18n/locales/en/session.json'
import enStats from '@/i18n/locales/en/stats.json'
import enStudy from '@/i18n/locales/en/study.json'
import ptSession from '@/i18n/locales/pt-BR/session.json'
import ptStats from '@/i18n/locales/pt-BR/stats.json'
import ptStudy from '@/i18n/locales/pt-BR/study.json'

/** `card.new` and `card.new_one` are the same key for this check: plural forms differ by language. */
function keys(tree: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = `${prefix}${key.replace(/_(zero|one|two|few|many|other)$/, '')}`
    return typeof value === 'object' && value !== null
      ? keys(value as Record<string, unknown>, `${path}.`)
      : [path]
  })
}

const unique = (list: string[]) => [...new Set(list)].sort()

describe('study, session and stats strings exist in both languages', () => {
  it.each([
    ['study', enStudy, ptStudy],
    ['session', enSession, ptSession],
    ['stats', enStats, ptStats],
  ])('%s has the same keys in en and pt-BR', (_name, en, pt) => {
    expect(unique(keys(pt))).toEqual(unique(keys(en)))
  })

  it('every plural has both _one and _other in English', () => {
    for (const tree of [enStudy, enSession, enStats]) {
      const flat = JSON.stringify(tree)
      const ones = [...flat.matchAll(/"([\w]+)_one"/g)].map((match) => match[1])
      for (const base of ones) expect(flat).toContain(`"${base}_other"`)
    }
  })
})
