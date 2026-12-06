import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ChipTone = 'neutral' | 'accent' | 'success' | 'warn' | 'danger' | 'info' | 'streak'

const TONES: Record<ChipTone, string> = {
  neutral: 'bg-fill-1 text-fg-muted',
  accent: 'bg-accent-bg text-accent-text',
  success: 'bg-success-bg text-success-text',
  warn: 'bg-warn-bg text-warn-text',
  danger: 'bg-danger-bg text-danger-text',
  info: 'bg-info-bg text-info-text',
  streak: 'bg-streak-bg text-streak-text',
}

export interface ChipProps extends ComponentProps<'span'> {
  tone?: ChipTone
  icon?: ReactNode
}

/** A small read-only label: state, count, tag. Not interactive (use SegmentedControl for filters). */
export function Chip({ tone = 'neutral', icon, className, children, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-sm px-2 text-caption font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
      {...props}
    >
      {icon ? (
        <span aria-hidden className="flex shrink-0">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  )
}
