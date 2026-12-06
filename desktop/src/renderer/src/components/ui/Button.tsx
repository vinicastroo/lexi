import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { FOCUS_RING, type ForcedState } from './force'
import { Kbd } from './Kbd'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<ComponentProps<'button'>, 'type'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Keeps the exact size: label hidden, spinner centred. Clicks are ignored. */
  loading?: boolean
  /** Toggle-style selected state (secondary and ghost). */
  selected?: boolean
  icon?: ReactNode
  /** Key hint shown inside the button ("Space", "Ctrl+Enter"). */
  kbd?: string
  type?: 'button' | 'submit' | 'reset'
  /** Freeze a state (component guide boards only). */
  'data-force'?: ForcedState
}

const BASE =
  'relative inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-md border border-transparent font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-(--duration-quick) ease-standard cursor-pointer disabled:cursor-not-allowed aria-busy:cursor-progress'

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-small',
  md: 'h-10 px-4 text-body',
  lg: 'h-12 px-5 text-body',
}

// Hover darkens only the border on bordered pieces; borderless ones use tints.
const VARIANTS: Record<ButtonVariant, string> = {
  primary: [
    'bg-primary text-on-primary',
    'enabled:[&:is(:hover,[data-force=hover])]:bg-primary-hover',
    'enabled:[&:is(:active,[data-force=pressed])]:bg-primary-pressed',
    'disabled:bg-fill-2 disabled:text-fg-disabled',
  ].join(' '),
  secondary: [
    'border-border bg-surface text-fg',
    'enabled:[&:is(:hover,[data-force=hover])]:border-border-hover',
    'enabled:[&:is(:active,[data-force=pressed])]:border-border-hover enabled:[&:is(:active,[data-force=pressed])]:bg-fill-1',
    'aria-pressed:border-fg! aria-pressed:shadow-[inset_0_0_0_1px_var(--color-fg)]',
    'disabled:text-fg-disabled',
  ].join(' '),
  ghost: [
    'text-fg-muted',
    'enabled:[&:is(:hover,[data-force=hover])]:bg-tint-hover enabled:[&:is(:hover,[data-force=hover])]:text-fg',
    'enabled:[&:is(:active,[data-force=pressed])]:bg-tint-pressed enabled:[&:is(:active,[data-force=pressed])]:text-fg',
    'aria-pressed:bg-tint-selected! aria-pressed:text-fg!',
    'disabled:text-fg-disabled',
  ].join(' '),
  // Destructive confirm: its own solid red ladder (white or ink text keeps AA in both themes).
  danger: [
    'bg-danger-strong text-on-primary',
    'enabled:[&:is(:hover,[data-force=hover])]:bg-danger-strong/90',
    'enabled:[&:is(:active,[data-force=pressed])]:bg-danger-strong/80',
    'disabled:bg-fill-2 disabled:text-fg-disabled',
  ].join(' '),
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  selected,
  icon,
  kbd,
  type = 'button',
  className,
  children,
  onClick,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-pressed={selected}
      onClick={loading ? undefined : onClick}
      className={cn(BASE, FOCUS_RING, SIZES[size], VARIANTS[variant], className)}
      {...props}
    >
      <span className={cn('inline-flex items-center justify-center gap-2', loading && 'invisible')}>
        {icon}
        {children}
        {kbd ? (
          <Kbd
            className={
              variant === 'primary' || variant === 'danger'
                ? 'border-on-primary/30 bg-transparent text-on-primary'
                : undefined
            }
          >
            {kbd}
          </Kbd>
        ) : null}
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      ) : null}
    </button>
  )
}
