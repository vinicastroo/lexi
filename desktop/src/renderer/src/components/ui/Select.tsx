import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { FOCUS_RING, type ForcedState } from './force'
import { CONTROL } from './Input'

export interface SelectProps extends ComponentProps<'select'> {
  invalid?: boolean
  'data-force'?: ForcedState
}

/** Native select, styled. Keeps the platform's keyboard and screen reader behaviour. */
export function Select({ className, invalid, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        aria-invalid={invalid || props['aria-invalid'] || undefined}
        className={cn(
          CONTROL,
          FOCUS_RING,
          'h-10 cursor-pointer appearance-none pr-9 disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-fg-muted"
      />
    </div>
  )
}
