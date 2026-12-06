import { describe, expect, it } from 'vitest'
import { applyTheme, resolveLanguage } from './theme'

describe('applyTheme', () => {
  it('forces light or dark through data-theme and removes it for system', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    applyTheme('system')
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })
})

describe('resolveLanguage', () => {
  it('keeps an explicit choice', () => {
    expect(resolveLanguage('en', 'pt-BR')).toBe('en')
    expect(resolveLanguage('pt-BR', 'en-US')).toBe('pt-BR')
  })

  it('follows the browser for "system": any pt locale is pt-BR', () => {
    expect(resolveLanguage('system', 'pt-BR')).toBe('pt-BR')
    expect(resolveLanguage('system', 'pt-PT')).toBe('pt-BR')
    expect(resolveLanguage('system', 'PT')).toBe('pt-BR')
    expect(resolveLanguage('system', 'fr-FR')).toBe('en')
    expect(resolveLanguage('system', 'en-GB')).toBe('en')
  })

  it('reads navigator.language by default', () => {
    expect(resolveLanguage('system')).toBe(navigator.language.startsWith('pt') ? 'pt-BR' : 'en')
  })
})
