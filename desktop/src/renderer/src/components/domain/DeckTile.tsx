import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { DECK_CLASSES, type CoverKey, type DeckColor, type Level, type Topic } from '@/lib/domain'
import { Chip } from '../ui/Chip'
import { FOCUS_RING, type ForcedState } from '../ui/force'
import { ProgressBar } from '../ui/ProgressBar'
import { Skeleton } from '../ui/Skeleton'
import { CoverArt } from './CoverArt'
import { LevelMeter } from './LevelMeter'

export interface DeckTileProps {
  name: string
  cover: CoverKey
  color: DeckColor
  topic?: Topic | null
  level?: Level | null
  /** Cards to review now. */
  due?: number
  /** New cards waiting. */
  newCount?: number
  /** Total cards: 0 shows "Empty · add cards". */
  total?: number
  /** 0 to 1, the mastered share. */
  mastery?: number
  selected?: boolean
  onClick?: () => void
  className?: string
  'data-force'?: ForcedState
}

/**
 * A deck as a visual card: its cover on the deck colour, name (two lines then truncated),
 * topic and level, today's chips and the mastery bar. Bordered, so hover only darkens the border.
 */
export function DeckTile({
  name,
  cover,
  color,
  topic,
  level,
  due = 0,
  newCount = 0,
  total,
  mastery = 0,
  selected = false,
  onClick,
  className,
  ...props
}: DeckTileProps) {
  const { t } = useTranslation('common')
  const colors = DECK_CLASSES[color]
  const empty = total === 0
  return (
    <button
      type="button"
      aria-pressed={selected || undefined}
      onClick={onClick}
      className={cn(
        'group flex w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-lg border border-border bg-surface text-left transition-[border-color,background-color] duration-(--duration-quick) ease-standard',
        '[&:is(:hover,[data-force=hover])]:border-border-hover',
        '[&:is(:active,[data-force=pressed])]:border-border-hover [&:is(:active,[data-force=pressed])]:bg-fill-1',
        'aria-pressed:border-fg! aria-pressed:shadow-[inset_0_0_0_1px_var(--color-fg)]',
        FOCUS_RING,
        className,
      )}
      {...props}
    >
      <span aria-hidden className={cn('flex h-28 items-center justify-center', colors.bg)}>
        <CoverArt cover={cover} size={88} />
      </span>
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="line-clamp-2 min-h-11 text-body font-semibold [overflow-wrap:anywhere] text-fg">
          {name}
        </span>
        {topic || level ? (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
            {topic ? (
              <span className={cn('font-medium', colors.text)}>{t(`topics.${topic}`)}</span>
            ) : null}
            {level ? <LevelMeter level={level} /> : null}
          </span>
        ) : null}
        <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {empty ? (
            <Chip>{t('labels.emptyDeck')}</Chip>
          ) : (
            <>
              {due > 0 ? <Chip tone="success">{t('units.dueCount', { count: due })}</Chip> : null}
              {newCount > 0 ? (
                <Chip tone="info">{t('units.newCount', { count: newCount })}</Chip>
              ) : null}
              {total !== undefined ? (
                <span className="ml-auto text-caption text-fg-muted tabular-nums">
                  {t('units.card', { count: total })}
                </span>
              ) : null}
            </>
          )}
        </span>
        {!empty ? <ProgressBar value={mastery} label={t('labels.mastery')} tone={color} /> : null}
      </span>
    </button>
  )
}

/** Same footprint as a DeckTile, for first loads. */
export function DeckTileSkeleton() {
  return (
    <div
      aria-hidden
      className="flex w-full flex-col overflow-hidden rounded-lg border border-border bg-surface"
    >
      <Skeleton className="h-28 rounded-none" />
      <div className="flex flex-col gap-2 p-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-1.5 w-full rounded-full" />
      </div>
    </div>
  )
}
