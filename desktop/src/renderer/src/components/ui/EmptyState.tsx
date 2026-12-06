import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { MascotExpression } from '@/lib/domain'
import { Mascot } from '../domain/Mascot'

export interface EmptyStateProps {
  title: string
  description?: ReactNode
  /** Mascot expression, or a custom node (an icon). Omit for no illustration. */
  mascot?: MascotExpression
  illustration?: ReactNode
  /** Buttons: one primary at most. */
  actions?: ReactNode
  className?: string
}

/** The one standard empty piece: illustration, a line that says what's next, and the action. */
export function EmptyState({
  title,
  description,
  mascot,
  illustration,
  actions,
  className,
}: EmptyStateProps) {
  return (
    <section
      className={cn(
        'mx-auto flex max-w-md flex-col items-center gap-2 px-6 py-12 text-center',
        className,
      )}
    >
      {mascot ? <Mascot expression={mascot} size={112} className="mb-2" /> : illustration}
      <h2 className="text-title font-semibold text-fg">{title}</h2>
      {description ? <p className="text-body text-fg-muted">{description}</p> : null}
      {actions ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{actions}</div>
      ) : null}
    </section>
  )
}
