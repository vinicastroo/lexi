import type { AiTestResult, ImportResult, Language, Level, Theme } from '@/lib/api-types'

export const DAILY_GOAL_RANGE = { min: 1, max: 500 } as const
export const NEW_PER_DAY_RANGE = { min: 0, max: 200 } as const
export const RETENTION_RANGE = { min: 80, max: 97 } as const
export const RATE_RANGE = { min: 0.5, max: 1.5, step: 0.1 } as const

export const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5'] as const
export const GITHUB_URL = 'https://github.com/vinicastroo'
export const LINKEDIN_URL = 'https://www.linkedin.com/in/vinicius-castro-da-costa'

export type SectionKey = 'study' | 'appearance' | 'voice' | 'ai' | 'data' | 'about'

export type KeyTest =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'works' | 'rejected' | 'offline' | 'noKey' | 'failed' }

export type ImportState =
  | { status: 'idle' }
  | { status: 'importing' }
  | { status: 'done'; result: ImportResult }
  | { status: 'error'; message: string }

export type ExportState = 'idle' | 'exporting' | 'done' | 'error'

export interface VoiceOption {
  voiceURI: string
  name: string
  lang: string
}

export type { Language, Level, Theme }

/** A whole number inside the range, or null (empty, decimals, letters, out of range). */
export function parseWhole(text: string, range: { min: number; max: number }): number | null {
  if (!/^\d+$/.test(text.trim())) return null
  const value = Number(text)
  return value >= range.min && value <= range.max ? value : null
}

/** The retention slider works in whole percents; the API stores 0.80 to 0.97. */
export const toPercent = (retention: number): number => Math.round(retention * 100)
export const fromPercent = (percent: number): number => Math.round(percent) / 100

/** Maps the engine's answer to the states of the key row. */
export function keyTestFrom(result: AiTestResult): KeyTest {
  if (result.ok) return { status: 'works' }
  if (result.code === 'invalid_api_key') return { status: 'rejected' }
  if (result.code === 'offline') return { status: 'offline' }
  if (result.code === 'no_api_key') return { status: 'noKey' }
  return { status: 'failed' }
}

/** "…a1B2" from the engine becomes "••••a1B2". */
export function keyPlaceholder(hint: string | null | undefined): string {
  return `••••${(hint ?? '').replace(/^[….]+/, '')}`
}
