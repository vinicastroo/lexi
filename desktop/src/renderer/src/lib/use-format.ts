import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  formatDuration,
  formatInterval,
  formatNumber,
  formatPercent,
  formatRelative,
  formatShortDate,
  type Lang,
} from './format'

/** The formatters of `lib/format` bound to the current UI language. */
export function useFormat() {
  const { i18n } = useTranslation()
  const lang: Lang = i18n.language === 'pt-BR' ? 'pt-BR' : 'en'
  return useMemo(
    () => ({
      lang,
      number: (value: number) => formatNumber(value, lang),
      percent: (ratio: number, digits?: number) => formatPercent(ratio, lang, digits),
      interval: (seconds: number) => formatInterval(seconds, lang),
      relative: (date: Date | string, now?: Date) => formatRelative(date, lang, now),
      duration: (ms: number) => formatDuration(ms, lang),
      shortDate: (date: Date | string, timeZone?: string) => formatShortDate(date, lang, timeZone),
    }),
    [lang],
  )
}
