import { cn } from '@/lib/cn'
import { DECK_CLASSES, type DeckColor } from '@/lib/domain'

export type ProgressTone = 'accent' | 'success' | 'info' | 'warn' | DeckColor

const FILL: Record<string, string> = {
  accent: 'bg-accent',
  success: 'bg-success-strong',
  info: 'bg-info-strong',
  warn: 'bg-warn-strong',
}

function progressFill(tone: ProgressTone): string {
  return FILL[tone] ?? DECK_CLASSES[tone as DeckColor].fill
}

export interface ProgressBarProps {
  /** 0 to `max`. */
  value: number
  max?: number
  /** Name for screen readers ("Cards mastered"). */
  label: string
  tone?: ProgressTone
  /** 'sm' 6 px, 'md' 8 px. */
  size?: 'sm' | 'md'
  className?: string
}

export function ProgressBar({
  value,
  max = 1,
  label,
  tone = 'accent',
  size = 'sm',
  className,
}: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      className={cn(
        'w-full overflow-hidden rounded-full bg-fill-2',
        size === 'sm' ? 'h-1.5' : 'h-2',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-(--duration-medium) ease-standard',
          progressFill(tone),
        )}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  )
}
