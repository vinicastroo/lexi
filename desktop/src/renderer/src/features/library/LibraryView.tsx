import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/domain'
import { ErrorState, SegmentedControl, Skeleton } from '@/components/ui'
import type { LibraryDeckOut } from '@/lib/api-types'
import { LEVELS } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { LibraryTile } from './LibraryTile'
import { sectionsOf, type LibraryLevelFilter } from './sections'

export interface LibraryViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry?: () => void
  retrying?: boolean
  decks?: readonly LibraryDeckOut[]
  level: LibraryLevelFilter
  onLevelChange: (level: LibraryLevelFilter) => void
  /** Library key being added now. */
  addingKey?: string | null
  onAdd: (key: string) => void
  onOpenDeck: (deckId: number) => void
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4'

/** 2.5 · Library: 8 environments with 3 ready decks each, added in one click. */
export function LibraryView({
  status,
  onRetry,
  retrying,
  decks,
  level,
  onLevelChange,
  addingKey = null,
  onAdd,
  onOpenDeck,
}: LibraryViewProps) {
  const { t } = useTranslation('library')
  const { t: tc } = useTranslation('common')
  const format = useFormat()
  const ready = status === 'ready' && decks
  const sections = ready ? sectionsOf(decks, level) : []
  const shownCount = sections.reduce((sum, section) => sum + section.decks.length, 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        description={ready ? t('subtitle', { count: shownCount }) : t('subtitleLoading')}
      />
      <SegmentedControl
        label={t('filter.level')}
        value={level}
        onChange={onLevelChange}
        disabled={status !== 'ready'}
        options={[
          { value: 'all', label: t('filter.all') },
          ...LEVELS.map((value) => ({ value, label: tc(`levels.${value}.name`) })),
        ]}
      />

      {status === 'loading' ? <LibrarySkeleton /> : null}
      {status === 'error' || (status === 'ready' && !decks) ? (
        <ErrorState
          title={t('error.title')}
          description={t('error.description')}
          onRetry={onRetry}
          retrying={retrying}
        />
      ) : null}

      {ready && level === 'all' ? (
        <div className="flex flex-col gap-8">
          {sections.map((section) => (
            <section
              key={section.topic}
              aria-labelledby={`library-${section.topic}`}
              className="flex flex-col gap-3"
            >
              <h2
                id={`library-${section.topic}`}
                className="flex items-baseline gap-2 text-title font-semibold text-fg"
              >
                {tc(`topics.${section.topic}`)}
                <span className="text-small font-medium text-fg-muted tabular-nums">
                  {t('addedOf', {
                    added: format.number(section.decks.filter((deck) => deck.installed).length),
                    total: format.number(section.decks.length),
                  })}
                </span>
              </h2>
              <ul className={GRID}>
                {section.decks.map((deck) => (
                  <li key={deck.key} className="flex min-w-0 flex-col">
                    <LibraryTile
                      deck={deck}
                      adding={addingKey === deck.key}
                      onAdd={onAdd}
                      onOpen={onOpenDeck}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      {ready && level !== 'all' ? (
        <ul className={GRID}>
          {sections.flatMap((section) =>
            section.decks.map((deck) => (
              <li key={deck.key} className="flex min-w-0 flex-col">
                <LibraryTile
                  deck={deck}
                  showTopic
                  adding={addingKey === deck.key}
                  onAdd={onAdd}
                  onOpen={onOpenDeck}
                />
              </li>
            )),
          )}
        </ul>
      ) : null}
    </div>
  )
}

/** Two sections of three tiles, in the final layout. */
function LibrarySkeleton() {
  const { t: tc } = useTranslation('common')
  return (
    <div aria-busy="true" className="flex flex-col gap-8">
      {[0, 1].map((section) => (
        <div key={section} className="flex flex-col gap-3">
          <Skeleton className="h-7 w-32" />
          <div className={GRID}>
            {[0, 1, 2].map((tile) => (
              <div
                key={tile}
                aria-hidden
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
              >
                <Skeleton className="h-24 rounded-none" />
                <div className="flex flex-col gap-3 p-4">
                  <Skeleton className="h-11 w-4/5" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <span role="status" className="sr-only">
        {tc('status.loading')}
      </span>
    </div>
  )
}
