import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setLanguage } from '@/i18n'
import { useFormat } from './use-format'

describe('useFormat', () => {
  it('binds every formatter to the UI language', () => {
    const en = renderHook(() => useFormat()).result.current
    expect(en.lang).toBe('en')
    expect(en.number(1234)).toBe('1,234')
    expect(en.percent(0.9)).toBe('90%')
    expect(en.interval(360)).toBe('6m')
    expect(en.duration(61_000)).toBe('1m 1s')
    expect(en.relative(new Date('2026-12-06T15:00:00Z'), new Date('2026-12-06T12:00:00Z'))).toBe(
      'in 3h',
    )
    expect(en.shortDate('2026-12-05T12:00:00Z', 'UTC')).toBe('Dec 5')

    setLanguage('pt-BR')
    const pt = renderHook(() => useFormat()).result.current
    expect(pt.lang).toBe('pt-BR')
    expect(pt.number(1234)).toBe('1.234')
    expect(pt.interval(86400)).toBe('1 dia')
  })
})
