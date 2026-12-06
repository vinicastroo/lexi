import { useCallback, useLayoutEffect, useRef, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { FOCUS_RING, type ForcedState } from './force'
import { CONTROL } from './Input'

export interface TextareaProps extends Omit<ComponentProps<'textarea'>, 'rows'> {
  invalid?: boolean
  /** Starting height in lines. */
  minRows?: number
  /** It grows with the text up to this many lines, then scrolls. */
  maxRows?: number
  'data-force'?: ForcedState
}

const LINE = 22 // --leading-body
const PADDING = 20 // py-2.5 (10) × 2 + borders

export function Textarea({
  className,
  invalid,
  minRows = 2,
  maxRows = 4,
  onChange,
  ref,
  ...props
}: TextareaProps) {
  const inner = useRef<HTMLTextAreaElement | null>(null)

  const resize = useCallback(() => {
    const el = inner.current
    if (!el) return
    el.style.height = 'auto'
    const max = maxRows * LINE + PADDING
    el.style.height = `${Math.min(el.scrollHeight, max)}px`
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden'
  }, [maxRows])

  useLayoutEffect(resize, [resize, props.value])

  return (
    <textarea
      ref={(node) => {
        inner.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      rows={minRows}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      onChange={(event) => {
        resize()
        onChange?.(event)
      }}
      className={cn(CONTROL, FOCUS_RING, 'resize-none py-2.5', className)}
      {...props}
    />
  )
}
