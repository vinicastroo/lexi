import { useTranslation } from 'react-i18next'
import { Chip } from '@/components/ui'
import type { HardCard } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'

export function HardestList({ cards }: { cards: readonly HardCard[] }) {
  const { t } = useTranslation('stats')
  const format = useFormat()
  if (cards.length === 0) return <p className="py-4 text-body text-fg-muted">{t('hardest.none')}</p>
  return (
    <ol className="flex flex-col">
      {cards.map((card, index) => (
        <li
          key={card.id}
          className="flex items-center gap-4 border-t border-divider py-3 first:border-t-0 first:pt-0 last:pb-0"
        >
          <span
            aria-hidden
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-fill-1 text-caption font-semibold text-fg-muted tabular-nums"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p lang="en" className="truncate text-body font-semibold text-fg" title={card.front}>
              {card.front}
            </p>
            <p className="truncate text-small text-fg-muted" title={card.back}>
              {card.back}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-small text-fg-muted tabular-nums">
              {t('hardest.againRate', { rate: format.percent(card.again_rate) })}
            </span>
            <Chip tone="danger">{t('hardest.lapses', { count: card.lapses })}</Chip>
          </div>
        </li>
      ))}
    </ol>
  )
}
