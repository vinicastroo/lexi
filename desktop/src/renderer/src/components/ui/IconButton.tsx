import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Button, type ButtonVariant } from './Button'
import { Tooltip } from './Tooltip'

export interface IconButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'icon' | 'kbd' | 'children' | 'variant' | 'aria-label'
> {
  /** Required: names the button for screen readers and shows as its tooltip. */
  label: string
  /** The Lucide icon element, e.g. `<Volume2 size={18} />`. */
  children: ReactNode
  variant?: Exclude<ButtonVariant, 'primary'> | 'primary'
}

const SQUARE = { sm: 'size-8', md: 'size-10', lg: 'size-12' } as const

/** Icon-only button. Square, ghost by default, with a tooltip. */
export function IconButton({
  label,
  children,
  variant = 'ghost',
  size = 'md',
  className,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={label}>
      <Button
        variant={variant}
        size={size}
        aria-label={label}
        className={cn('px-0', SQUARE[size], className)}
        {...props}
      >
        {children}
      </Button>
    </Tooltip>
  )
}
