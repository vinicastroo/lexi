import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { LEVELS, type Level } from '@/lib/domain'

export interface LevelMeterProps {
  level: Level
  /** Show the name ("Intermediate"). */
  showLabel?: boolean
  /** Show the CEFR range ("B1–B2"). */
  showCefr?: boolean
  className?: string
}

const BAR_HEIGHT = ['h-2', 'h-3', 'h-4'] as const

/** Three bars (1 to 3), never a colour: colour already means deck and rating. */
export function LevelMeter({
  level,
  showLabel = true,
  showCefr = false,
  className,
}: LevelMeterProps) {
  const { t } = useTranslation('common')
  const filled = LEVELS.indexOf(level) + 1
  const name = t(`levels.${level}.name`)
  const cefr = t(`levels.${level}.cefr`)
  const text = [showLabel ? name : null, showCefr ? cefr : null].filter(Boolean).join(' · ')
  return (
    <span
      role={text ? undefined : 'img'}
      aria-label={text ? undefined : `${name} · ${cefr}`}
      className={cn(
        'inline-flex items-end gap-1.5 text-small font-medium text-fg-muted',
        className,
      )}
    >
      <span aria-hidden className="inline-flex items-end gap-0.5" data-filled={filled}>
        {BAR_HEIGHT.map((height, index) => (
          <span
            key={height}
            className={cn(
              'w-1 rounded-full',
              height,
              index < filled ? 'bg-fg-muted' : 'bg-fg-muted/25',
            )}
          />
        ))}
      </span>
      {text ? <span className="leading-none">{text}</span> : null}
    </span>
  )
}
