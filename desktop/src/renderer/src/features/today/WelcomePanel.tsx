import { Check, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { CoverArt, Mascot } from '@/components/domain'
import { Button, ErrorState, SegmentedControl, Skeleton } from '@/components/ui'
import type { LibraryDeckOut } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { DECK_CLASSES, LEVELS, type Level } from '@/lib/domain'

export interface WelcomePanelProps {
  level: Level
  onLevelChange: (level: Level) => void
  /** The library decks of `level`, one per environment. */
  starters: readonly LibraryDeckOut[]
  startersStatus: 'loading' | 'error' | 'ready'
  onRetryStarters?: () => void
  /** Library key being added right now (its button shows loading). */
  addingKey?: string | null
  onAdd: (key: string) => void
  onBrowseLibrary: () => void
  onCreateDeck: () => void
  onGenerate: () => void
}

/**
 * The one first-time welcome (Today and Decks): Lexi, a level picker and the 8 library decks of
 * that level to add in one click, then the other ways in.
 */
export function WelcomePanel({
  level,
  onLevelChange,
  starters,
  startersStatus,
  onRetryStarters,
  addingKey = null,
  onAdd,
  onBrowseLibrary,
  onCreateDeck,
  onGenerate,
}: WelcomePanelProps) {
  const { t } = useTranslation('today')
  const { t: tc } = useTranslation('common')
  return (
    <section
      aria-labelledby="welcome-title"
      className="mx-auto flex max-w-4xl flex-col items-center gap-5 py-4 text-center"
    >
      <Mascot expression="happy" size={96} />
      <div className="flex flex-col gap-1.5">
        <h1 id="welcome-title" className="text-heading font-bold text-fg">
          {t('welcome.title')}
        </h1>
        <p className="text-body text-fg-muted">{t('welcome.description')}</p>
      </div>
      <SegmentedControl
        label={tc('levels.label')}
        value={level}
        onChange={onLevelChange}
        options={LEVELS.map((value) => ({
          value,
          label: `${tc(`levels.${value}.name`)} · ${tc(`levels.${value}.cefr`)}`,
        }))}
      />
      <div className="w-full text-left">
        {startersStatus === 'error' ? (
          <ErrorState
            title={t('welcome.startersError')}
            onRetry={onRetryStarters}
            description={t('welcome.startersErrorHint')}
          />
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            {startersStatus === 'loading'
              ? Array.from({ length: 8 }, (_, index) => <StarterSkeleton key={index} />)
              : starters.map((deck) => (
                  <StarterTile
                    key={deck.key}
                    deck={deck}
                    adding={addingKey === deck.key}
                    onAdd={() => onAdd(deck.key)}
                  />
                ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary" onClick={onBrowseLibrary}>
          {t('welcome.browse')}
        </Button>
        <Button onClick={onCreateDeck}>{t('welcome.create')}</Button>
        <Button variant="ghost" onClick={onGenerate}>
          {t('welcome.generate')}
        </Button>
      </div>
    </section>
  )
}

interface StarterTileProps {
  deck: LibraryDeckOut
  adding: boolean
  onAdd: () => void
}

/** A library deck as a compact cover tile with a one-click Add. Added decks show the check. */
function StarterTile({ deck, adding, onAdd }: StarterTileProps) {
  const { t } = useTranslation('today')
  const { t: tc } = useTranslation('common')
  const colors = DECK_CLASSES[deck.color]
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <span aria-hidden className={cn('flex h-16 items-center justify-center', colors.bg)}>
        <CoverArt cover={deck.cover} size={52} />
      </span>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="line-clamp-2 min-h-9 text-small font-semibold [overflow-wrap:anywhere] text-fg">
            {deck.name}
          </p>
          <p className="text-caption text-fg-muted">
            <span className={cn('font-medium', colors.text)}>{tc(`topics.${deck.topic}`)}</span>
            {' · '}
            {tc('units.card', { count: deck.card_count })}
          </p>
        </div>
        {deck.installed ? (
          <span className="inline-flex h-8 items-center justify-center gap-1.5 text-small font-semibold text-success-text">
            <Check aria-hidden size={16} strokeWidth={1.75} />
            {tc('status.added')}
          </span>
        ) : (
          <Button
            size="sm"
            loading={adding}
            icon={<Plus aria-hidden size={16} strokeWidth={1.75} />}
            aria-label={t('welcome.addDeck', { name: deck.name })}
            onClick={onAdd}
          >
            {tc('buttons.add')}
          </Button>
        )}
      </div>
    </li>
  )
}

function StarterSkeleton() {
  return (
    <li
      aria-hidden
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
    >
      <Skeleton className="h-16 rounded-none" />
      <div className="flex flex-col gap-2 p-3">
        <Skeleton className="h-9 w-4/5" />
        <Skeleton className="h-8 w-full" />
      </div>
    </li>
  )
}
