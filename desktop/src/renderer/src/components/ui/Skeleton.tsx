import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** A placeholder block with the final layout's size. Static under reduced motion. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-fill-2 motion-reduce:animate-none', className)}
      {...props}
    />
  )
}
