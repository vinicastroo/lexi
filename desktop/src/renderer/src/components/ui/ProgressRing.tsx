import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface ProgressRingProps {
  value: number
  max?: number
  label: string
  /** Outer diameter in px. */
  size?: number
  thickness?: number
  /** Centre content (a number, a check). */
  children?: ReactNode
  className?: string
}

/** Daily goal ring. The text inside is the visible value; the ring itself is announced as a progressbar. */
export function ProgressRing({
  value,
  max = 1,
  label,
  size = 96,
  thickness = 8,
  children,
  className,
}: ProgressRingProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const complete = ratio >= 1
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={thickness}
          className="stroke-fill-2"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          className={cn(
            'transition-[stroke-dashoffset] duration-(--duration-medium) ease-standard',
            complete ? 'stroke-success-strong' : 'stroke-accent',
          )}
        />
      </svg>
      {children ? (
        <div className="absolute inset-0 flex items-center justify-center text-center">
          {children}
        </div>
      ) : null}
    </div>
  )
}
