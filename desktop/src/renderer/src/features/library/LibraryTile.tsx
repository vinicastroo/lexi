import { Check, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { CoverArt, LevelMeter } from '@/components/domain'
import { Button, Chip } from '@/components/ui'
import type { LibraryDeckOut } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { DECK_CLASSES } from '@/lib/domain'

export interface LibraryTileProps {
  deck: LibraryDeckOut
  /** Show the environment above the name (when the grid isn't split into sections). */
  showTopic?: boolean
  /** Installing right now: the Add button keeps its size and shows a spinner. */
  adding?: boolean
  onAdd: (key: string) => void
  onOpen: (deckId: number) => void
}

/** A library deck: cover on its colour, name, level, card count, 3 sample words and Add. */
export function LibraryTile({ deck, showTopic, adding, onAdd, onOpen }: LibraryTileProps) {
  const { t } = useTranslation('library')
  const { t: tc } = useTranslation('common')
  const colors = DECK_CLASSES[deck.color]
  const nameId = `library-${deck.key}`
  return (
    <article
      aria-labelledby={nameId}
      className="relative flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface"
    >
      <div aria-hidden className={cn('flex h-24 items-center justify-center', colors.bg)}>
        <CoverArt cover={deck.cover} size={76} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          {showTopic ? (
            <span className={cn('text-small font-medium', colors.text)}>
              {tc(`topics.${deck.topic}`)}
            </span>
          ) : null}
          <h3
            id={nameId}
            className="line-clamp-2 min-h-11 text-body font-semibold [overflow-wrap:anywhere] text-fg"
          >
            {deck.name}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
            <LevelMeter level={deck.level} showCefr />
            <span className="tabular-nums">{tc('units.card', { count: deck.card_count })}</span>
          </div>
        </div>
        <p
          lang="en"
          className="line-clamp-2 min-h-10 text-small text-fg-muted"
          title={deck.sample.map((word) => `${word.front} · ${word.back}`).join('\n')}
        >
          <span className="sr-only">{t('samples')}: </span>
          {deck.sample.map((word) => word.front).join(' · ')}
        </p>
        <div className="mt-auto flex h-8 items-center gap-2">
          {deck.installed ? (
            <>
              <Chip tone="success" icon={<Check size={14} strokeWidth={2} />}>
                {tc('status.added')}
              </Chip>
              {deck.installed_deck_id !== null ? (
                <Button
                  size="sm"
                  className="ml-auto"
                  onClick={() => onOpen(deck.installed_deck_id as number)}
                >
                  {t('openDeck')}
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              size="sm"
              className="w-full"
              loading={adding}
              icon={<Plus aria-hidden size={16} strokeWidth={1.75} />}
              aria-label={t('addDeck', { name: deck.name })}
              onClick={() => onAdd(deck.key)}
            >
              {tc('buttons.add')}
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
