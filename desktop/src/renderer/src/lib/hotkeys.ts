import { useEffect, useRef } from 'react'

export type HotkeyHandler = (event: KeyboardEvent) => void
export interface HotkeyOptions {
  /** Fire even while typing in an input, textarea, select or editable element. */
  allowInInput?: boolean
}
export type HotkeyBinding = HotkeyHandler | ({ handler: HotkeyHandler } & HotkeyOptions)
/** `{ space: flip, '1': again, 'mod+enter': save, escape: leave }` */
export type HotkeyBindings = Record<string, HotkeyBinding>

interface ParsedCombo {
  key: string
  mod: boolean
  shift: boolean
  alt: boolean
}

const ALIASES: Record<string, string> = { esc: 'escape', ' ': 'space', spacebar: 'space' }

export function parseCombo(combo: string): ParsedCombo {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
  const key = parts[parts.length - 1] ?? ''
  const modifiers = parts.slice(0, -1)
  return {
    key: ALIASES[key] ?? key,
    mod: modifiers.includes('mod') || modifiers.includes('ctrl') || modifiers.includes('meta'),
    shift: modifiers.includes('shift'),
    alt: modifiers.includes('alt'),
  }
}

export function matchesCombo(event: KeyboardEvent, combo: string): boolean {
  const parsed = parseCombo(combo)
  const key = ALIASES[event.key.toLowerCase()] ?? event.key.toLowerCase()
  if (key !== parsed.key) return false
  if (parsed.mod !== (event.ctrlKey || event.metaKey)) return false
  if (parsed.alt !== event.altKey) return false
  // Symbols such as "?" already need shift: only compare it for letters, digits and named keys.
  if (/^[a-z0-9]$|^[a-z]{2,}$/.test(parsed.key) && parsed.shift !== event.shiftKey) return false
  return true
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const editable = target.getAttribute('contenteditable')
  if (
    target.isContentEditable ||
    editable === '' ||
    editable === 'true' ||
    editable === 'plaintext-only'
  )
    return true
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type)
  return target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
}

/** Inputs you don't type into: shortcuts keep working while they have focus. */
const NON_TEXT_INPUTS = new Set([
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'range',
  'color',
  'file',
  'image',
])

/**
 * Window-level shortcuts. Ignored while typing in a field unless the binding
 * sets `allowInInput` (e.g. `mod+enter` to save). Matched keys call preventDefault.
 */
export function useHotkeys(
  bindings: HotkeyBindings,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const ref = useRef(bindings)
  useEffect(() => {
    ref.current = bindings
  })

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return
      const typing = isTypingTarget(event.target)
      for (const [combo, binding] of Object.entries(ref.current)) {
        const { handler, allowInInput } =
          typeof binding === 'function' ? { handler: binding, allowInInput: false } : binding
        if (typing && !allowInInput) continue
        if (!matchesCombo(event, combo)) continue
        event.preventDefault()
        handler(event)
        return
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
