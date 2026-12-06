import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'

export interface FieldProps {
  label: string
  /** Marks the field as optional with a quiet tag. Required fields carry no tag. */
  optional?: boolean
  hint?: ReactNode
  error?: ReactNode
  /** Character counter, shown as "12 / 500" and warning near the limit. */
  counter?: { value: number; max: number }
  /** The control: Input, Textarea, Select... It receives id, aria-describedby and aria-invalid. */
  children: ReactElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>
  className?: string
}

export function Field({ label, optional, hint, error, counter, children, className }: FieldProps) {
  const { t } = useTranslation('common')
  const uid = useId()
  const controlId = children.props.id ?? `${uid}-control`
  const hintId = `${uid}-hint`
  const errorId = `${uid}-error`
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
  const nearLimit = counter ? counter.value >= counter.max * 0.9 : false
  const overLimit = counter ? counter.value > counter.max : false

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={controlId} className="text-small font-semibold text-fg">
          {label}
          {optional ? (
            <span className="ml-1.5 font-medium text-fg-muted">({t('status.optional')})</span>
          ) : null}
        </label>
        {counter ? (
          <span
            className={cn(
              'font-mono text-caption',
              overLimit ? 'text-danger-text' : nearLimit ? 'text-warn-text' : 'text-fg-muted',
            )}
          >
            {counter.value} / {counter.max}
          </span>
        ) : null}
      </div>
      {isValidElement(children)
        ? cloneElement(children, {
            id: controlId,
            'aria-describedby': describedBy,
            'aria-invalid': error ? true : children.props['aria-invalid'],
          })
        : children}
      {error ? (
        <p id={errorId} role="alert" className="text-small text-danger-text">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-small text-fg-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
