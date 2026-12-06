import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { ForcedState } from './force'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  disabled?: boolean
  /** Freeze a state (component guide boards only). */
  force?: ForcedState
}

export interface SegmentedControlProps<T extends string> {
  /** Names the group for screen readers ("Level", "Theme"). */
  label: string
  options: readonly SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

/**
 * A radio group drawn as bordered buttons. Arrow keys move and select (native radios);
 * the selected one inks its border like any selected bordered piece, the weight never changes.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
  disabled,
  className,
}: SegmentedControlProps<T>) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex flex-wrap gap-2', className)}
    >
      {options.map((option) => {
        const isDisabled = disabled || option.disabled
        return (
          <label
            key={option.value}
            className={cn(
              'group relative inline-flex items-center justify-center gap-2 rounded-md border border-border bg-surface font-semibold text-fg transition-[border-color] duration-(--duration-quick) ease-standard select-none',
              size === 'sm' ? 'h-8 px-3 text-small' : 'h-10 px-4 text-body',
              isDisabled
                ? 'cursor-not-allowed text-fg-disabled'
                : 'cursor-pointer hover:border-border-hover active:bg-fill-1',
              option.force === 'hover' && 'border-border-hover',
              option.force === 'pressed' && 'border-border-hover bg-fill-1',
              option.force === 'focus' && 'outline-2 outline-offset-2 outline-focus',
              'has-checked:border-fg! has-checked:shadow-[inset_0_0_0_1px_var(--color-fg)]',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={isDisabled}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0"
            />
            {option.icon}
            <span>{option.label}</span>
          </label>
        )
      })}
    </div>
  )
}
