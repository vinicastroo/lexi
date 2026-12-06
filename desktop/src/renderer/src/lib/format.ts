export type Lang = 'en' | 'pt-BR'

const MINUTE = 60
const HOUR = 3600
const DAY = 86400

function numberFormat(lang: Lang, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(lang, options)
}

/** 1234 -> "1,234" (en) · "1.234" (pt-BR) */
export function formatNumber(value: number, lang: Lang): string {
  return numberFormat(lang).format(value)
}

/** 0.9 -> "90%" */
export function formatPercent(ratio: number, lang: Lang, fractionDigits = 0): string {
  return numberFormat(lang, {
    style: 'percent',
    maximumFractionDigits: fractionDigits,
  }).format(ratio)
}

/** Largest whole unit: <1m, 6m, 1d, 4d, 3mo, 1.2y (pt-BR: <1 min, 6 min, 1 dia, 3 meses). */
export function formatInterval(seconds: number, lang: Lang): string {
  const pt = lang === 'pt-BR'
  const s = Math.max(0, seconds)
  if (s < MINUTE) return pt ? '<1 min' : '<1m'
  if (s < HOUR) {
    const n = Math.round(s / MINUTE)
    return pt ? `${n} min` : `${n}m`
  }
  if (s < DAY) {
    const n = Math.round(s / HOUR)
    return pt ? `${n} h` : `${n}h`
  }
  const days = s / DAY
  if (days < 30) {
    const n = Math.round(days)
    return pt ? `${n} ${n === 1 ? 'dia' : 'dias'}` : `${n}d`
  }
  if (days < 365) {
    const n = Math.round(days / 30)
    return pt ? `${n} ${n === 1 ? 'mês' : 'meses'}` : `${n}mo`
  }
  const years = numberFormat(lang, { maximumFractionDigits: 1 }).format(
    Math.round((days / 365) * 10) / 10,
  )
  return pt ? `${years} ${years === '1' ? 'ano' : 'anos'}` : `${years}y`
}

/** "in 3h" · "3h ago" (pt-BR: "em 3h" · "há 3h"). Uses the largest whole unit. */
export function formatRelative(date: Date | string, lang: Lang, now: Date = new Date()): string {
  const target = typeof date === 'string' ? new Date(date) : date
  const diff = (target.getTime() - now.getTime()) / 1000
  const abs = Math.abs(diff)
  const pt = lang === 'pt-BR'
  let value: string
  if (abs < MINUTE) {
    return pt ? 'agora' : 'now'
  } else if (abs < HOUR) {
    value = pt ? `${Math.round(abs / MINUTE)} min` : `${Math.round(abs / MINUTE)}m`
  } else if (abs < DAY) {
    value = `${Math.round(abs / HOUR)}h`
  } else if (abs < 30 * DAY) {
    value = `${Math.round(abs / DAY)}d`
  } else if (abs < 365 * DAY) {
    value = pt ? `${Math.round(abs / (30 * DAY))} m` : `${Math.round(abs / (30 * DAY))}mo`
  } else {
    value = `${Math.round(abs / (365 * DAY))}${pt ? ' a' : 'y'}`
  }
  if (diff >= 0) return pt ? `em ${value}` : `in ${value}`
  return pt ? `há ${value}` : `${value} ago`
}

/** 134000 -> "2m 14s" · "2 min 14 s". Under a minute: "45s" · "45 s". */
export function formatDuration(ms: number, lang: Lang): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pt = lang === 'pt-BR'
  const parts: string[] = []
  if (h) parts.push(pt ? `${h} h` : `${h}h`)
  if (m) parts.push(pt ? `${m} min` : `${m}m`)
  if (s || parts.length === 0) parts.push(pt ? `${s} s` : `${s}s`)
  return parts.join(' ')
}

/** "Dec 5" (en) · "5 dez" (pt-BR). */
export function formatShortDate(date: Date | string, lang: Lang, timeZone?: string): string {
  const value = typeof date === 'string' ? new Date(date) : date
  const parts = new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    timeZone,
  }).formatToParts(value)
  const day = parts.find((p) => p.type === 'day')?.value ?? ''
  const month = (parts.find((p) => p.type === 'month')?.value ?? '').replace(/\.$/, '')
  return lang === 'pt-BR' ? `${day} ${month}` : `${month} ${day}`
}
