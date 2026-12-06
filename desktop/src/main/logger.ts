import { appendFileSync, mkdirSync, statSync, truncateSync } from 'node:fs'
import path from 'node:path'

export const MAX_LOG_BYTES = 1_000_000

/**
 * Appends timestamped lines to `<userData>/logs/engine.log`. The file is truncated at startup
 * when it grew past `MAX_LOG_BYTES`, so it never grows without bound. Logging must never crash
 * the app: every failure is swallowed.
 */
export function createFileLogger(logFile: string, now: () => Date = () => new Date()) {
  try {
    mkdirSync(path.dirname(logFile), { recursive: true })
    if (statSync(logFile).size > MAX_LOG_BYTES) truncateSync(logFile, 0)
  } catch {
    // missing file or unwritable folder: handled by the append below
  }
  return (line: string): void => {
    try {
      appendFileSync(logFile, `${now().toISOString()} ${line}\n`)
    } catch {
      // ignore
    }
  }
}
