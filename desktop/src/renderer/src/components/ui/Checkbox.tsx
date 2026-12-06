import { Check } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { ForcedState } from './force'

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: ReactNode
  description?: ReactNode
  'data-force'?: ForcedState
}

/** Native checkbox (keyboard and screen readers for free) with a bordered box that inks when checked. */
export function Checkbox({ label, description, className, disabled, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        'group inline-flex items-start gap-3 text-body',
        disabled ? 'cursor-not-allowed text-fg-disabled' : 'cursor-pointer text-fg',
        className,
      )}
    >
      <input type="checkbox" disabled={disabled} className="peer sr-only" {...props} />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm border border-border bg-surface text-transparent transition-[background-color,border-color] duration-(--duration-quick) ease-standard',
          'group-hover:peer-enabled:border-border-hover peer-data-[force=hover]:border-border-hover',
          'peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-data-[force=focus]:outline-2 peer-data-[force=focus]:outline-offset-2 peer-data-[force=focus]:outline-focus',
          'peer-disabled:border-border peer-disabled:bg-fill-1 peer-disabled:peer-checked:bg-fill-2 peer-disabled:peer-checked:text-fg-disabled',
        )}
      >
        <Check size={14} strokeWidth={3} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{label}</span>
        {description ? <span className="text-small text-fg-muted">{description}</span> : null}
      </span>
    </label>
  )
}
