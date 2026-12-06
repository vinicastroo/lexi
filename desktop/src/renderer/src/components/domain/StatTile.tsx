import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface StatTileProps {
  label: string
  /** The big number or a dash. Display face. */
  value: ReactNode
  /** Quiet line under the value ("best 21", "Needs 10 reviews"). */
  hint?: ReactNode
  icon?: ReactNode
  className?: string
}

export function StatTile({ label, value, hint, icon, className }: StatTileProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-lg border border-border bg-surface p-4',
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-small font-medium text-fg-muted">
        {icon ? (
          <span aria-hidden className="flex shrink-0">
            {icon}
          </span>
        ) : null}
        {label}
      </div>
      <div className="font-display text-hero font-bold text-fg tabular-nums">{value}</div>
      {hint ? <div className="text-small text-fg-muted">{hint}</div> : null}
    </div>
  )
}
