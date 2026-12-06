import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('joins and drops falsy values', () => {
    expect(cn('a', null, 0, undefined, ['c'], { d: true, e: false })).toBe('a c d')
  })

  it('lets a later colour role win', () => {
    expect(cn('text-fg', 'text-fg-muted')).toBe('text-fg-muted')
    expect(cn('bg-surface', 'bg-deck-sky-bg')).toBe('bg-deck-sky-bg')
  })

  it('keeps a font size and a colour together (text-* is two groups)', () => {
    expect(cn('text-small text-fg-muted')).toBe('text-small text-fg-muted')
    expect(cn('text-body', 'text-title', 'text-fg')).toBe('text-title text-fg')
    expect(cn('text-fg-muted', 'text-heading')).toBe('text-fg-muted text-heading')
  })

  it('merges custom shadows, fonts and easing', () => {
    expect(cn('shadow-float', 'shadow-float-strong')).toBe('shadow-float-strong')
    expect(cn('font-sans', 'font-display')).toBe('font-display')
    expect(cn('font-display', 'font-bold')).toBe('font-display font-bold')
    expect(cn('ease-standard', 'ease-pop')).toBe('ease-pop')
  })

  it('merges borders and radii normally', () => {
    expect(cn('border-border', 'border-border-hover')).toBe('border-border-hover')
    expect(cn('rounded-md', 'rounded-xl')).toBe('rounded-xl')
    expect(cn('p-2', 'px-4')).toBe('p-2 px-4')
  })
})
