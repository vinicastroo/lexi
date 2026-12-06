import { Search, Sparkles, Plus } from 'lucide-react'
import type { RefCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { DeckTile, DeckTileSkeleton, PageHeader } from '@/components/domain'
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  SearchInput,
  SegmentedControl,
} from '@/components/ui'
import type { DeckOut } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { LEVELS } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { WelcomePanel, type WelcomePanelProps } from '@/features/today/WelcomePanel'
import { filterDecks, groupByTopic, type DeckLevelFilter } from './filter'

export interface DecksViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry?: () => void
  retrying?: boolean
  decks?: readonly DeckOut[]
  search: string
  onSearchChange: (value: string) => void
  level: DeckLevelFilter
  onLevelChange: (level: DeckLevelFilter) => void
  grouped: boolean
  onGroupedChange: (grouped: boolean) => void
  /** A deck created a moment ago: its tile is outlined for a few seconds. */
  highlightId?: number | null
  /** Used by the first-time welcome (no decks yet). */
  welcome: WelcomePanelProps
  searchInput?: RefCallback<HTMLInputElement>
  onOpenDeck: (deckId: number) => void
  onNewDeck: () => void
  onBrowseLibrary: () => void
  onGenerate: () => void
}

/** 2.1 · Decks: every deck as a tile, with search, level filter and grouping by environment. */
export function DecksView({ searchInput, ...props }: DecksViewProps) {
  const { status, decks, welcome } = props
  const { t } = useTranslation('decks')
  const { t: tc } = useTranslation('common')
  const format = useFormat()

  if (status === 'ready' && decks && decks.length === 0) return <WelcomePanel {...welcome} />

  const ready = status === 'ready' && decks
  const filtered = ready ? filterDecks(decks, { search: props.search, level: props.level }) : []
  const filtering = props.search.trim() !== '' || props.level !== 'all'

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 -mx-8 -mt-8 flex flex-col gap-4 bg-bg px-8 pt-8 pb-4">
        <PageHeader
          title={t('title')}
          description={ready ? t('subtitle', { count: decks.length }) : undefined}
          actions={
            <>
              <Button
                variant="ghost"
                icon={<Sparkles aria-hidden size={16} strokeWidth={1.75} />}
                onClick={props.onGenerate}
              >
                {t('actions.generate')}
              </Button>
              <Button onClick={props.onBrowseLibrary}>{t('actions.browse')}</Button>
              <Button
                variant="primary"
                icon={<Plus aria-hidden size={16} strokeWidth={1.75} />}
                onClick={props.onNewDeck}
              >
                {t('actions.new')}
              </Button>
            </>
          }
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="w-64">
            <SearchInput
              type="search"
              ref={searchInput}
              aria-label={t('search.label')}
              placeholder={t('search.placeholder')}
              leading={<Search size={16} strokeWidth={1.75} />}
              value={props.search}
              disabled={status !== 'ready'}
              onChange={(event) => props.onSearchChange(event.target.value)}
            />
          </div>
          <SegmentedControl
            label={t('filter.level')}
            size="sm"
            value={props.level}
            onChange={props.onLevelChange}
            disabled={status !== 'ready'}
            options={[
              { value: 'all', label: t('filter.all') },
              ...LEVELS.map((value) => ({ value, label: tc(`levels.${value}.name`) })),
            ]}
          />
          <div className="ml-auto">
            <Checkbox
              label={t('group')}
              checked={props.grouped}
              disabled={status !== 'ready'}
              onChange={(event) => props.onGroupedChange(event.target.checked)}
            />
          </div>
        </div>
      </div>

      <div className="mt-4">
        {status === 'loading' ? (
          <div aria-busy="true" className={GRID}>
            {Array.from({ length: 8 }, (_, index) => (
              <DeckTileSkeleton key={index} />
            ))}
          </div>
        ) : null}
        {status === 'error' || (status === 'ready' && !decks) ? (
          <ErrorState
            title={t('error.title')}
            description={t('error.description')}
            onRetry={props.onRetry}
            retrying={props.retrying}
          />
        ) : null}
        {ready && filtered.length === 0 ? (
          <EmptyState
            title={
              props.search.trim()
                ? t('none.titleSearch', { search: props.search.trim() })
                : t('none.titleLevel')
            }
            description={filtering ? t('none.description') : undefined}
            actions={
              <Button
                onClick={() => {
                  props.onSearchChange('')
                  props.onLevelChange('all')
                }}
              >
                {props.search.trim() && props.level === 'all'
                  ? t('none.clearSearch')
                  : t('none.clearFilters')}
              </Button>
            }
          />
        ) : null}
        {ready && filtered.length > 0 ? (
          props.grouped ? (
            <div className="flex flex-col gap-8">
              {groupByTopic(filtered).map((section) => (
                <section
                  key={section.topic ?? 'other'}
                  aria-labelledby={`decks-section-${section.topic ?? 'other'}`}
                  className="flex flex-col gap-3"
                >
                  <h2
                    id={`decks-section-${section.topic ?? 'other'}`}
                    className="flex items-baseline gap-2 text-title font-semibold text-fg"
                  >
                    <SectionTitle topic={section.topic} />
                    <span className="text-small font-medium text-fg-muted tabular-nums">
                      {format.number(section.decks.length)}
                    </span>
                  </h2>
                  <DeckGrid
                    highlightId={props.highlightId}
                    onOpenDeck={props.onOpenDeck}
                    decks={section.decks}
                  />
                </section>
              ))}
            </div>
          ) : (
            <DeckGrid
              highlightId={props.highlightId}
              onOpenDeck={props.onOpenDeck}
              decks={filtered}
            />
          )
        ) : null}
      </div>
    </div>
  )
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4'

function SectionTitle({ topic }: { topic: DeckGroupTopic }) {
  const { t } = useTranslation('decks')
  const { t: tc } = useTranslation('common')
  return <>{topic ? tc(`topics.${topic}`) : t('other')}</>
}

type DeckGroupTopic = ReturnType<typeof groupByTopic>[number]['topic']

function DeckGrid({
  decks,
  highlightId,
  onOpenDeck,
}: { decks: readonly DeckOut[] } & Pick<DecksViewProps, 'highlightId' | 'onOpenDeck'>) {
  return (
    <ul className={GRID}>
      {decks.map((deck) => (
        <li
          key={deck.id}
          id={`deck-${deck.id}`}
          className={cn(
            'flex min-w-0 rounded-lg transition-shadow duration-(--duration-medium) ease-standard',
            highlightId === deck.id && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
          )}
        >
          <DeckTile
            name={deck.name}
            cover={deck.cover}
            color={deck.color}
            topic={deck.topic}
            level={deck.level}
            due={deck.counts.due_now}
            newCount={deck.counts.new}
            total={deck.counts.total}
            mastery={deck.counts.total > 0 ? deck.counts.mature / deck.counts.total : 0}
            onClick={() => onOpenDeck(deck.id)}
          />
        </li>
      ))}
    </ul>
  )
}
