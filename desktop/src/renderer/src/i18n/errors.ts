import type { TFunction } from 'i18next'
import { ApiError } from '../lib/api'
import type { Resources } from './resources'

export type ErrorCode = keyof Resources['common']['errors']

const KNOWN = new Set<string>([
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
  'validation',
  'network',
  'unknown',
])

/** Maps anything thrown by the API layer to a translated key of `common:errors`. */
export function errorCode(error: unknown): ErrorCode {
  if (error instanceof ApiError)
    return (KNOWN.has(error.code) ? error.code : 'unknown') as ErrorCode
  // fetch() rejects with a TypeError when the engine can't be reached
  if (error instanceof TypeError) return 'network'
  return 'unknown'
}

/** User-facing message for any error, in the current language. */
export function errorMessage(t: TFunction<'common'>, error: unknown): string {
  return t(`errors.${errorCode(error)}`)
}
