import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { RatingKey } from '@/lib/domain'
import { FOCUS_RING, type ForcedState } from '../ui/force'
import { Kbd } from '../ui/Kbd'
import { Spinner } from '../ui/Spinner'

export interface RatingButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  rating: RatingKey
  /** Next interval, already formatted ("6 min", "1 d"). */
  interval: string
  /** The key that answers ("1" to "4"). */
  keyHint: string
  /** Keeps the exact size while saving. */
  loading?: boolean
  /** Looks pressed (the answer came from the keyboard). */
  pressed?: boolean
  'data-force'?: ForcedState
}

const TONES: Record<RatingKey, string> = {
  again: 'bg-rate-again-bg text-rate-again-text',
  hard: 'bg-rate-hard-bg text-rate-hard-text',
  good: 'bg-rate-good-bg text-rate-good-text',
  easy: 'bg-rate-easy-bg text-rate-easy-text',
}

/**
 * Again, Hard, Good, Easy. Borderless, so hover and press are translucent tints over the
 * rating colour; the label and interval never change weight.
 */
export function RatingButton({
  rating,
  interval,
  keyHint,
  loading = false,
  pressed = false,
  disabled,
  className,
  onClick,
  ...props
}: RatingButtonProps) {
  const { t } = useTranslation('common')
  return (
    <button
      type="button"
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-keyshortcuts={keyHint}
      data-pressed={pressed || undefined}
      onClick={loading ? undefined : onClick}
      className={cn(
        'relative flex h-16 w-full min-w-24 cursor-pointer flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg transition-colors duration-(--duration-quick) ease-standard',
        'before:pointer-events-none before:absolute before:inset-0 before:bg-transparent before:transition-colors before:duration-(--duration-quick)',
        'enabled:[&:is(:hover,[data-force=hover])]:before:bg-tint-hover',
        'data-[pressed]:before:bg-tint-pressed enabled:[&:is(:active,[data-force=pressed])]:before:bg-tint-pressed',
        'disabled:cursor-not-allowed disabled:bg-fill-1 disabled:text-fg-disabled aria-busy:cursor-progress',
        FOCUS_RING,
        TONES[rating],
        className,
      )}
      {...props}
    >
      <span className={cn('flex flex-col items-center gap-0.5', loading && 'invisible')}>
        <span className="text-body leading-5 font-semibold">{t(`ratings.${rating}`)}</span>
        <span className="flex items-center gap-1.5 text-caption font-medium opacity-90">
          {interval}
          <Kbd className="h-4 min-w-4 border-current/30 bg-transparent text-current">{keyHint}</Kbd>
        </span>
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      ) : null}
    </button>
  )
}
