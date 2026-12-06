import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createFileLogger, MAX_LOG_BYTES } from './logger'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lexi-log-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('createFileLogger', () => {
  const fixedNow = () => new Date('2026-12-06T10:00:00.000Z')

  it('creates the logs folder and appends timestamped lines', () => {
    const file = path.join(dir, 'logs', 'engine.log')
    const log = createFileLogger(file, fixedNow)
    log('[engine] hello')
    log('[engine] world')
    expect(readFileSync(file, 'utf8')).toBe(
      '2026-12-06T10:00:00.000Z [engine] hello\n2026-12-06T10:00:00.000Z [engine] world\n',
    )
  })

  it('truncates a log that grew too large', () => {
    const file = path.join(dir, 'engine.log')
    writeFileSync(file, 'x'.repeat(MAX_LOG_BYTES + 1))
    const log = createFileLogger(file, fixedNow)
    log('fresh')
    expect(readFileSync(file, 'utf8')).toBe('2026-12-06T10:00:00.000Z fresh\n')
  })

  it('never throws when the folder is unwritable', () => {
    const blocker = path.join(dir, 'file')
    writeFileSync(blocker, '')
    const log = createFileLogger(path.join(blocker, 'engine.log'))
    expect(() => log('ignored')).not.toThrow()
  })
})
