import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { FOCUS_RING, type ForcedState } from './force'

/** Shared look of every bordered text control (input, textarea, select). */
export const CONTROL =
  'w-full rounded-md border border-border bg-surface px-3 text-body text-fg placeholder:text-fg-placeholder transition-[border-color] duration-(--duration-quick) ease-standard enabled:[&:is(:hover,[data-force=hover])]:border-border-hover focus-visible:border-focus data-[force=focus]:border-focus aria-invalid:border-danger-strong disabled:cursor-not-allowed disabled:border-border disabled:bg-fill-1 disabled:text-fg-disabled read-only:bg-fill-1 outline-focus ' +
  FOCUS_RING

export interface InputProps extends ComponentProps<'input'> {
  invalid?: boolean
  'data-force'?: ForcedState
}

export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={cn(CONTROL, 'h-10', className)}
      {...props}
    />
  )
}

export interface InputAdornmentProps extends InputProps {
  leading?: ReactNode
}

/** An input with an icon inside on the left (search). */
export function SearchInput({ leading, className, ...props }: InputAdornmentProps) {
  const id = useId()
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-muted"
      >
        {leading}
      </span>
      <Input id={props.id ?? id} className={cn('pl-9', className)} {...props} />
    </div>
  )
}
