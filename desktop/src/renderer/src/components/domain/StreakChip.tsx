import { Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'

export interface StreakChipProps {
  days: number
  /** The flame fills once today's study counted. */
  studiedToday?: boolean
  className?: string
}

/** The streak: orange flame (outline until today counts) and "6 day streak". */
export function StreakChip({ days, studiedToday = false, className }: StreakChipProps) {
  const { t } = useTranslation('app')
  const active = days > 0
  return (
    <span
      data-extended={studiedToday || undefined}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-small font-semibold whitespace-nowrap',
        active ? 'bg-streak-bg text-streak-text' : 'bg-fill-1 text-fg-muted',
        className,
      )}
    >
      <Flame
        aria-hidden
        size={16}
        strokeWidth={1.75}
        className={active ? 'text-streak' : undefined}
        fill={studiedToday && active ? 'currentColor' : 'none'}
      />
      {active ? t('shell.streak', { count: days }) : t('shell.streakNone')}
    </span>
  )
}
