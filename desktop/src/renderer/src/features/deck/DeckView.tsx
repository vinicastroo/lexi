import {
  ArrowLeft,
  Download,
  FileUp,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useRef, type ChangeEvent, type RefCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { CoverArt, LevelMeter } from '@/components/domain'
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  SearchInput,
  Select,
  Skeleton,
} from '@/components/ui'
import type { CardOut, DeckOut } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { DECK_CLASSES } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { CARD_COLUMNS, CardRow } from './CardRow'

export type CardSortKey = 'next_review' | 'newest' | 'alphabetical'

export interface CardListState {
  status: 'loading' | 'error' | 'ready'
  items: readonly CardOut[]
  /** Cards matching the search (all of them without one). */
  total: number
  hasMore: boolean
  loadingMore?: boolean
  onRetry?: () => void
  onLoadMore: () => void
}

export interface DeckViewProps {
  status: 'loading' | 'error' | 'notFound' | 'ready'
  onRetry?: () => void
  retrying?: boolean
  deck?: DeckOut
  cards: CardListState
  search: string
  onSearchChange: (value: string) => void
  sort: CardSortKey
  onSortChange: (sort: CardSortKey) => void
  /** Reference time for "in 3h" (defaults to now). */
  now?: Date
  searchInput?: RefCallback<HTMLInputElement>
  /** An export is being fetched. */
  exporting?: boolean
  onBack: () => void
  onStudy: () => void
  onAddCard: () => void
  onOpenCard: (cardId: number) => void
  onDeleteCard: (cardId: number) => void
  onEditDeck: () => void
  onGenerate: () => void
  onImportFile: (file: File) => void
  onExport: () => void
  onDeleteDeck: () => void
}

/** 2.2 · Deck: coloured header, study and add actions, menu, and the searchable card list. */
export function DeckView(props: DeckViewProps) {
  const { status, deck } = props
  const { t } = useTranslation('deck')

  if (status === 'notFound') {
    return (
      <EmptyState
        mascot="wow"
        title={t('notFound.title')}
        description={t('notFound.description')}
        actions={
          <Button variant="primary" onClick={props.onBack}>
            {t('backToDecks')}
          </Button>
        }
      />
    )
  }
  if (status === 'error' || (status === 'ready' && !deck)) {
    return (
      <div className="flex flex-col gap-4">
        <BackButton onBack={props.onBack} />
        <ErrorState
          title={t('error.title')}
          description={t('error.description')}
          onRetry={props.onRetry}
          retrying={props.retrying}
        />
      </div>
    )
  }
  if (status === 'loading' || !deck) return <DeckSkeleton onBack={props.onBack} />
  return <DeckReady {...props} deck={deck} />
}

function BackButton({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('deck')
  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3"
        icon={<ArrowLeft aria-hidden size={16} strokeWidth={1.75} />}
        onClick={onBack}
      >
        {t('backToDecks')}
      </Button>
    </div>
  )
}

function DeckReady({ searchInput, ...props }: DeckViewProps & { deck: DeckOut }) {
  const { deck, cards, search, now } = props
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  const format = useFormat()
  const fileInput = useRef<HTMLInputElement>(null)
  const colors = DECK_CLASSES[deck.color]
  const { counts } = deck
  const studyCount = counts.due_now + counts.new
  const pickFile = () => fileInput.current?.click()
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // picking the same file twice must fire again
    if (file) props.onImportFile(file)
  }
  const searching = search.trim() !== ''
  const emptyDeck = counts.total === 0

  const studyLabel =
    studyCount > 0
      ? t('study.label', { count: studyCount })
      : emptyDeck
        ? t('study.empty')
        : counts.next_due_at
          ? t('study.nothingDueNext', { when: format.relative(counts.next_due_at, now) })
          : t('study.nothingDue')

  return (
    <div className="flex flex-col gap-4">
      <BackButton onBack={props.onBack} />

      <header
        className={cn('flex flex-wrap items-start gap-6 rounded-xl p-6', colors.bg)}
        aria-labelledby="deck-name"
      >
        <CoverArt cover={deck.cover} size={96} />
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2">
          <h1
            id="deck-name"
            className="line-clamp-2 text-heading font-bold [overflow-wrap:anywhere] text-fg"
          >
            {deck.name}
          </h1>
          {deck.topic || deck.level ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small">
              {deck.topic ? (
                <span className={cn('font-semibold', colors.text)}>
                  {tc(`topics.${deck.topic}`)}
                </span>
              ) : null}
              {deck.level ? <LevelMeter level={deck.level} showCefr className="text-fg" /> : null}
            </div>
          ) : null}
          {deck.description ? (
            <p className="line-clamp-2 text-body text-fg-muted">{deck.description}</p>
          ) : null}
          <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
            <Stat label={t('stats.total')} value={format.number(counts.total)} />
            <Stat label={t('stats.due')} value={format.number(counts.due_now)} />
            <Stat label={t('stats.new')} value={format.number(counts.new)} />
            <Stat label={t('stats.learning')} value={format.number(counts.learning)} />
          </dl>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Button variant="primary" size="lg" disabled={studyCount === 0} onClick={props.onStudy}>
            {studyLabel}
          </Button>
          <div className="flex items-center gap-2">
            <Button
              icon={<Plus aria-hidden size={16} strokeWidth={1.75} />}
              kbd="N"
              onClick={props.onAddCard}
            >
              {t('addCard')}
            </Button>
            <Menu>
              <MenuTrigger asChild>
                <IconButton variant="secondary" label={t('menu.label')}>
                  <MoreHorizontal aria-hidden size={18} strokeWidth={1.75} />
                </IconButton>
              </MenuTrigger>
              <MenuContent>
                <MenuItem
                  icon={<Pencil aria-hidden size={16} strokeWidth={1.75} />}
                  onSelect={props.onEditDeck}
                >
                  {t('menu.edit')}
                </MenuItem>
                <MenuItem
                  icon={<Sparkles aria-hidden size={16} strokeWidth={1.75} />}
                  onSelect={props.onGenerate}
                >
                  {t('menu.generate')}
                </MenuItem>
                <MenuItem
                  icon={<FileUp aria-hidden size={16} strokeWidth={1.75} />}
                  onSelect={pickFile}
                >
                  {t('menu.import')}
                </MenuItem>
                <MenuItem
                  icon={<Download aria-hidden size={16} strokeWidth={1.75} />}
                  disabled={props.exporting}
                  onSelect={props.onExport}
                >
                  {t('menu.export')}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  danger
                  icon={<Trash2 aria-hidden size={16} strokeWidth={1.75} />}
                  onSelect={props.onDeleteDeck}
                >
                  {t('menu.delete')}
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        </div>
      </header>

      <input
        ref={fileInput}
        type="file"
        hidden
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        aria-label={t('menu.import')}
        data-testid="import-input"
        onChange={onFile}
      />

      <section aria-label={t('cards.title')} className="flex flex-col">
        <div className="sticky top-0 z-10 -mx-8 flex flex-col gap-2 bg-bg px-8 pt-2 pb-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-72 max-w-full">
              <SearchInput
                type="search"
                ref={searchInput}
                aria-label={t('search.label')}
                placeholder={t('search.placeholder')}
                leading={<Search size={16} strokeWidth={1.75} />}
                value={search}
                onChange={(event) => props.onSearchChange(event.target.value)}
              />
            </div>
            <div className="w-48">
              <Select
                aria-label={t('sort.label')}
                value={props.sort}
                onChange={(event) => props.onSortChange(event.target.value as CardSortKey)}
              >
                <option value="next_review">{t('sort.next_review')}</option>
                <option value="newest">{t('sort.newest')}</option>
                <option value="alphabetical">{t('sort.alphabetical')}</option>
              </Select>
            </div>
            <p className="ml-auto text-small text-fg-muted tabular-nums" aria-live="polite">
              {cards.status === 'ready'
                ? searching
                  ? t('cards.found', { count: cards.total })
                  : tc('units.card', { count: cards.total })
                : ''}
            </p>
          </div>
          {cards.status === 'ready' && cards.items.length > 0 ? <ColumnHeader /> : null}
        </div>

        {cards.status === 'loading' ? <RowsSkeleton /> : null}
        {cards.status === 'error' ? (
          <ErrorState
            title={t('cards.errorTitle')}
            description={t('cards.errorDescription')}
            onRetry={cards.onRetry}
          />
        ) : null}
        {cards.status === 'ready' && cards.items.length === 0 ? (
          searching ? (
            <EmptyState
              title={t('cards.noMatch', { search: search.trim() })}
              description={t('cards.noMatchHint')}
              actions={
                <Button onClick={() => props.onSearchChange('')}>{t('cards.clearSearch')}</Button>
              }
            />
          ) : (
            <EmptyState
              mascot="think"
              title={t('cards.emptyTitle')}
              description={t('cards.emptyDescription')}
              actions={
                <>
                  <Button variant="primary" onClick={props.onAddCard}>
                    {t('addCard')}
                  </Button>
                  <Button onClick={props.onGenerate}>{t('menu.generate')}</Button>
                  <Button onClick={pickFile}>{t('menu.import')}</Button>
                </>
              }
            />
          )
        ) : null}
        {cards.status === 'ready' && cards.items.length > 0 ? (
          <>
            <ul className="flex flex-col">
              {cards.items.map((card) => (
                <CardRow
                  key={card.id}
                  card={card}
                  now={now}
                  onOpen={props.onOpenCard}
                  onDelete={props.onDeleteCard}
                />
              ))}
            </ul>
            <div className="mt-4 flex flex-col items-center gap-2">
              <p className="text-small text-fg-muted tabular-nums">
                {t('cards.showing', {
                  shown: format.number(cards.items.length),
                  total: format.number(cards.total),
                })}
              </p>
              {cards.hasMore ? (
                <Button loading={cards.loadingMore} onClick={cards.onLoadMore}>
                  {tc('buttons.loadMore')}
                </Button>
              ) : null}
            </div>
          </>
        ) : null}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dd className="order-1 font-display text-title font-bold text-fg tabular-nums">{value}</dd>
      <dt className="order-2 text-small text-fg-muted">{label}</dt>
    </div>
  )
}

function ColumnHeader() {
  const { t } = useTranslation('deck')
  return (
    <div
      aria-hidden
      className="flex items-center border-b border-divider text-caption font-semibold text-fg-muted"
    >
      <div className={cn('grid min-w-0 flex-1 gap-4 px-3 pb-2', CARD_COLUMNS)}>
        <span>{t('columns.front')}</span>
        <span>{t('columns.meaning')}</span>
        <span>{t('columns.next')}</span>
        <span>{t('columns.state')}</span>
      </div>
      <span className="w-11 shrink-0" />
    </div>
  )
}

function RowsSkeleton() {
  const { t: tc } = useTranslation('common')
  return (
    <div aria-busy="true" className="flex flex-col">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} aria-hidden className="flex items-center border-b border-divider">
          <div className={cn('grid min-w-0 flex-1 items-center gap-4 px-3 py-3', CARD_COLUMNS)}>
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-4 w-4/5" />
            </div>
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-6 w-16" />
          </div>
          <span className="w-11 shrink-0" />
        </div>
      ))}
      <span role="status" className="sr-only">
        {tc('status.loading')}
      </span>
    </div>
  )
}

/** The header and the first rows in the final layout. */
function DeckSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <BackButton onBack={onBack} />
      <div className="flex flex-wrap items-start gap-6 rounded-xl bg-fill-1 p-6">
        <Skeleton className="size-24 rounded-lg" />
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-7 w-64" />
        </div>
        <div className="flex flex-col items-end gap-2">
          <Skeleton className="h-12 w-52" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-10 w-48" />
      </div>
      <RowsSkeleton />
    </div>
  )
}
