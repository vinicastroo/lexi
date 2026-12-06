import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Spinner } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { FieldStatus } from './use-auto-save'

/** "Saved" with a check, or a small spinner while saving. Always takes the same room, so nothing jumps. */
export function SaveBadge({ status }: { status?: FieldStatus }) {
  const { t } = useTranslation('settings')
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex h-5 w-[5.5rem] shrink-0 items-center gap-1 text-caption font-medium text-fg-muted"
    >
      {status?.state === 'saved' ? (
        <>
          <Check aria-hidden size={14} strokeWidth={2.25} className="text-success-strong" />
          {t('field.saved')}
        </>
      ) : status?.state === 'saving' ? (
        <>
          <Spinner size={12} />
          {t('field.saving')}
        </>
      ) : null}
    </span>
  )
}

export interface SettingRowProps {
  label: string
  hint?: ReactNode
  /** Id of the control this row labels. Rows with a group of controls omit it. */
  htmlFor?: string
  status?: FieldStatus
  /** Shown under the control: validation, or "couldn't save". */
  error?: ReactNode
  children: ReactNode
  /** Don't draw the Saved badge (rows that don't auto-save). */
  noBadge?: boolean
  className?: string
}

/** One setting: label and hint on the left, the control on the right, its save state beside it. */
export function SettingRow({
  label,
  hint,
  htmlFor,
  status,
  error,
  children,
  noBadge,
  className,
}: SettingRowProps) {
  const { t } = useTranslation('settings')
  const message = error ?? (status?.state === 'error' ? t('field.failed') : null)
  return (
    <div className={cn('grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-x-8 py-4', className)}>
      <div>
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-body font-semibold text-fg">
            {label}
          </label>
        ) : (
          <p className="text-body font-semibold text-fg">{label}</p>
        )}
        {hint ? <p className="mt-0.5 text-small text-fg-muted">{hint}</p> : null}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">{children}</div>
          {noBadge ? null : <SaveBadge status={status} />}
        </div>
        {message ? (
          <p role="alert" className="mt-1.5 text-small text-danger-text">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-lg border border-border bg-surface px-6 pt-5 pb-1"
    >
      <h2 id={`${id}-title`} className="text-title font-semibold text-fg">
        {title}
      </h2>
      {description ? <p className="mt-0.5 text-body text-fg-muted">{description}</p> : null}
      <div className="mt-2 divide-y divide-divider">{children}</div>
    </section>
  )
}
