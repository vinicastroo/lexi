import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** A key cap: shortcuts and hints ("Space", "1", "Ctrl"). */
export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-fill-1 px-1 font-mono text-caption leading-none font-medium text-fg-muted',
        className,
      )}
      {...props}
    />
  )
}
