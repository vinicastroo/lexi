import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { useFormat } from '@/lib/use-format'

export interface CountsBarProps {
  new: number
  learning: number
  review: number
  className?: string
}

/** new · learning · review in info, warn and success, as in Anki and Study's top bar. */
export function CountsBar({ new: newCount, learning, review, className }: CountsBarProps) {
  const { t } = useTranslation('common')
  const format = useFormat()
  const items = [
    { key: 'new', value: newCount, tone: 'text-info-text' },
    { key: 'learning', value: learning, tone: 'text-warn-text' },
    { key: 'review', value: review, tone: 'text-success-text' },
  ] as const
  return (
    <ul className={cn('flex items-center gap-4 text-small font-semibold', className)}>
      {items.map((item) => (
        <li key={item.key} className="flex items-baseline gap-1.5">
          <span className={cn('tabular-nums', item.tone)}>{format.number(item.value)}</span>
          <span className="font-medium text-fg-muted">{t(`counts.${item.key}`)}</span>
        </li>
      ))}
    </ul>
  )
}
