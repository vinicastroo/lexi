import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { Button } from './Button'

export interface ErrorStateProps {
  title: string
  description?: ReactNode
  onRetry?: () => void
  retrying?: boolean
  retryLabel?: string
  className?: string
}

/** Inline "couldn't load" card: says what failed and offers Try again, in the final layout's place. */
export function ErrorState({
  title,
  description,
  onRetry,
  retrying,
  retryLabel,
  className,
}: ErrorStateProps) {
  const { t } = useTranslation('common')
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-4 rounded-lg border border-border bg-surface p-5',
        className,
      )}
    >
      <span
        aria-hidden
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-text"
      >
        <TriangleAlert size={18} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-body font-semibold text-fg">{title}</h3>
        {description ? <p className="mt-0.5 text-body text-fg-muted">{description}</p> : null}
        {onRetry ? (
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            loading={retrying}
            onClick={onRetry}
          >
            {retryLabel ?? t('buttons.retry')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
