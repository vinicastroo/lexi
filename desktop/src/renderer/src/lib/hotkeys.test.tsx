import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { matchesCombo, parseCombo, useHotkeys, type HotkeyBindings } from './hotkeys'

function Harness({ bindings, enabled = true }: { bindings: HotkeyBindings; enabled?: boolean }) {
  useHotkeys(bindings, { enabled })
  return (
    <div>
      <input aria-label="field" />
      <textarea aria-label="notes" />
      <button>button</button>
    </div>
  )
}

describe('parseCombo and matchesCombo', () => {
  it('parses modifiers and aliases', () => {
    expect(parseCombo('mod+Enter')).toEqual({ key: 'enter', mod: true, shift: false, alt: false })
    expect(parseCombo('esc').key).toBe('escape')
    expect(parseCombo('Shift+?')).toMatchObject({ key: '?', shift: true })
  })

  it('matches the key and the exact modifiers', () => {
    const press = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init)
    expect(matchesCombo(press({ key: ' ' }), 'space')).toBe(true)
    expect(matchesCombo(press({ key: '1' }), '1')).toBe(true)
    expect(matchesCombo(press({ key: '1', ctrlKey: true }), '1')).toBe(false)
    expect(matchesCombo(press({ key: 'Enter', ctrlKey: true }), 'mod+enter')).toBe(true)
    expect(matchesCombo(press({ key: 'Enter', metaKey: true }), 'mod+enter')).toBe(true)
    expect(matchesCombo(press({ key: 'Enter' }), 'mod+enter')).toBe(false)
    expect(matchesCombo(press({ key: 'Escape' }), 'escape')).toBe(true)
    expect(matchesCombo(press({ key: 'p', shiftKey: true }), 'p')).toBe(false)
    expect(matchesCombo(press({ key: '?', shiftKey: true }), '?')).toBe(true)
    expect(matchesCombo(press({ key: 'a', altKey: true }), 'alt+a')).toBe(true)
  })
})

describe('useHotkeys', () => {
  it('fires bindings for matching keys', async () => {
    const flip = vi.fn()
    const again = vi.fn()
    render(<Harness bindings={{ space: flip, '1': again }} />)
    const user = userEvent.setup()
    await user.keyboard('{ }')
    await user.keyboard('1')
    await user.keyboard('2')
    expect(flip).toHaveBeenCalledTimes(1)
    expect(again).toHaveBeenCalledTimes(1)
  })

  it('ignores keys while typing in an input or textarea', async () => {
    const handler = vi.fn()
    render(<Harness bindings={{ '1': handler, space: handler }} />)
    const user = userEvent.setup()
    await user.click(document.querySelector('input')!)
    await user.keyboard('12 ')
    await user.click(document.querySelector('textarea')!)
    await user.keyboard('1 ')
    expect(handler).not.toHaveBeenCalled()
  })

  it('lets a binding opt in to firing inside fields', async () => {
    const save = vi.fn()
    render(<Harness bindings={{ 'mod+enter': { handler: save, allowInInput: true } }} />)
    const user = userEvent.setup()
    await user.click(document.querySelector('textarea')!)
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('does nothing when disabled', async () => {
    const handler = vi.fn()
    render(<Harness bindings={{ escape: handler }} enabled={false} />)
    await userEvent.setup().keyboard('{Escape}')
    expect(handler).not.toHaveBeenCalled()
  })

  it('uses the latest handler without re-subscribing', async () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<Harness bindings={{ p: first }} />)
    rerender(<Harness bindings={{ p: second }} />)
    await userEvent.setup().keyboard('p')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('prevents the default of a matched key and stops after the first match', async () => {
    const a = vi.fn((event: KeyboardEvent) => expect(event.defaultPrevented).toBe(true))
    const b = vi.fn()
    render(<Harness bindings={{ e: a, 'shift+e': b }} />)
    await userEvent.setup().keyboard('e')
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).not.toHaveBeenCalled()
  })

  it('ignores contenteditable targets', async () => {
    const handler = vi.fn()
    render(
      <>
        <Harness bindings={{ u: handler }} />
        <div contentEditable suppressContentEditableWarning tabIndex={0} data-testid="edit" />
      </>,
    )
    const edit = document.querySelector<HTMLElement>('[contenteditable]')!
    edit.focus()
    edit.dispatchEvent(new KeyboardEvent('keydown', { key: 'u', bubbles: true }))
    expect(handler).not.toHaveBeenCalled()
  })

  it('keeps shortcuts working while a radio or checkbox has focus', () => {
    const handler = vi.fn()
    render(
      <>
        <Harness bindings={{ n: handler }} />
        <input type="radio" aria-label="Basic" />
        <input type="checkbox" aria-label="Include" />
        <input type="text" aria-label="Name" />
      </>,
    )
    for (const label of ['Basic', 'Include']) {
      const input = document.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!
      input.focus()
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))
    }
    expect(handler).toHaveBeenCalledTimes(2)
    const text = document.querySelector<HTMLInputElement>('[aria-label="Name"]')!
    text.focus()
    text.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
