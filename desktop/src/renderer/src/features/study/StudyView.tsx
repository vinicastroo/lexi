import { Pencil, Undo2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { CountsBar, RatingButton } from '@/components/domain'
import { Button, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { Rating, StudyNext } from '@/lib/api-types'
import { DECK_CLASSES } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import {
  countdownParts,
  intervalSeconds,
  RATING_ORDER,
  sessionProgress,
  sessionTotal,
} from './logic'
import { CARD_HEIGHT, StudyCardView } from './StudyCardView'

export interface StudyViewProps {
  status: 'loading' | 'error' | 'ready'
  /** The queue head. `card: null` means nothing is due. */
  data?: StudyNext | null
  /** A name, `null` for "All decks", `undefined` while it isn't known yet. */
  deckName?: string | null
  flipped: boolean
  /** Answers given so far this session. */
  answered: number
  /** The rating being saved: its button looks pressed. */
  savingRating?: Rating | null
  /** The save takes over a second: the pressed button shows a spinner. */
  slowSaving?: boolean
  canListen: boolean
  listening?: boolean
  /** Deterministic clock for "Next card in …". */
  now: Date
  onExit: () => void
  onFlip: () => void
  onAnswer: (rating: Rating) => void
  onUndo: () => void
  onEdit: () => void
  onListen: () => void
  onRetry: () => void
  onBackToToday: () => void
  onAddCards: () => void
}

/** 3.1 Study: the most used screen. All its states come in through props. */
export function StudyView(props: StudyViewProps) {
  const { t } = useTranslation('study')
  const { status, data, deckName, answered, onExit } = props
  const item = status === 'ready' ? (data?.card ?? null) : null
  const color = item?.deck.color
  const counts = data?.counts ?? { new: 0, learning: 0, review: 0 }
  const total = sessionTotal(answered, counts)
  const showProgress = status === 'ready' && item !== null

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <header className="grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 px-6">
        <div className="flex">
          <Button
            variant="ghost"
            size="sm"
            icon={<X size={16} strokeWidth={1.75} />}
            kbd="Esc"
            onClick={onExit}
          >
            {t('exit')}
          </Button>
        </div>
        <DeckLabel name={deckName} color={color} loading={status === 'loading'} />
        <div className="flex justify-end">
          {status === 'ready' && data ? (
            <CountsBar new={counts.new} learning={counts.learning} review={counts.review} />
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-[728px] flex-1 flex-col justify-center gap-5 px-6 pb-10">
        <ProgressBar
          className={showProgress || status === 'loading' ? undefined : 'invisible'}
          label={t('progress', { done: answered, total })}
          value={showProgress ? sessionProgress(answered, counts) : 0}
          tone={color ?? 'accent'}
        />
        <CardArea {...props} item={item} />
        <ActionArea {...props} item={item} />
        <footer
          className={cn('flex h-8 items-center justify-center gap-2', item ? '' : 'invisible')}
          aria-hidden={item ? undefined : true}
        >
          <Button
            variant="ghost"
            size="sm"
            icon={<Undo2 size={16} strokeWidth={1.75} />}
            kbd="U"
            aria-label={t('actions.undoLabel')}
            disabled={!item || Boolean(props.savingRating)}
            onClick={props.onUndo}
          >
            {t('actions.undo')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil size={16} strokeWidth={1.75} />}
            kbd="E"
            aria-label={t('actions.editLabel')}
            disabled={!item}
            onClick={props.onEdit}
          >
            {t('actions.edit')}
          </Button>
        </footer>
      </main>
    </div>
  )
}

function DeckLabel({
  name,
  color,
  loading,
}: {
  name?: string | null
  color?: keyof typeof DECK_CLASSES
  loading: boolean
}) {
  const { t } = useTranslation('study')
  if (name === undefined) return loading ? <Skeleton className="h-5 w-32" /> : <span />
  return (
    <div className="flex max-w-[360px] min-w-0 items-center justify-center gap-2">
      {color && name !== null ? (
        <span
          aria-hidden
          className={cn('size-2.5 shrink-0 rounded-full', DECK_CLASSES[color].fill)}
        />
      ) : null}
      <h1 className="truncate text-body font-semibold text-fg" title={name ?? undefined}>
        {name ?? t('allDecks')}
      </h1>
    </div>
  )
}

type AreaProps = StudyViewProps & { item: StudyNext['card'] }

function CardArea({
  status,
  item,
  data,
  flipped,
  canListen,
  listening,
  now,
  ...handlers
}: AreaProps) {
  const { t } = useTranslation('study')
  if (status === 'loading') {
    return (
      <div
        aria-busy
        className={cn('flex flex-col rounded-xl border border-border bg-surface', CARD_HEIGHT)}
      >
        <Skeleton className="m-5 h-6 w-16" />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-10">
          <Skeleton className="h-12 w-3/5" />
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div
        className={cn(
          'flex flex-col justify-center rounded-xl border border-border bg-surface p-8',
          CARD_HEIGHT,
        )}
      >
        <ErrorState
          title={t('error.title')}
          description={t('error.body')}
          onRetry={handlers.onRetry}
          className="border-0 p-0"
        />
      </div>
    )
  }
  if (!item) {
    const nextDue = data?.next_due_at
    const wait = nextDue ? new Date(nextDue).getTime() - now.getTime() : null
    const parts = wait === null ? null : countdownParts(wait)
    const time = parts ? t(`countdown.${parts.unit}`, { d: parts.d, h: parts.h, m: parts.m }) : ''
    return (
      <div
        className={cn(
          'flex flex-col justify-center rounded-xl border border-border bg-surface',
          CARD_HEIGHT,
        )}
      >
        <EmptyState
          mascot="sleepy"
          title={t('empty.title')}
          description={parts ? t('empty.next', { time }) : t('empty.none')}
          actions={
            <>
              <Button variant="primary" onClick={handlers.onBackToToday}>
                {t('empty.backToToday')}
              </Button>
              <Button variant="secondary" onClick={handlers.onAddCards}>
                {t('empty.addCards')}
              </Button>
            </>
          }
          className="py-6"
        />
      </div>
    )
  }
  return (
    <StudyCardView
      item={item}
      flipped={flipped}
      canListen={canListen}
      listening={listening}
      onListen={handlers.onListen}
    />
  )
}

function ActionArea({
  status,
  item,
  flipped,
  savingRating,
  slowSaving,
  onFlip,
  onAnswer,
}: AreaProps) {
  const { t } = useTranslation('study')
  const format = useFormat()
  if (status === 'loading') return <Skeleton className="h-16 w-full rounded-lg" />
  if (status !== 'ready' || !item) return <div aria-hidden className="h-16" />
  if (!flipped) {
    return (
      <Button variant="primary" size="lg" kbd="Space" className="h-16 w-full" onClick={onFlip}>
        {t('card.showAnswer')}
      </Button>
    )
  }
  return (
    <div className="grid grid-cols-4 gap-3">
      {RATING_ORDER.map(({ rating, key }) => {
        const seconds = intervalSeconds(item.intervals, rating)
        return (
          <RatingButton
            key={rating}
            rating={key}
            keyHint={String(rating)}
            interval={seconds === undefined ? '—' : format.interval(seconds)}
            pressed={savingRating === rating}
            loading={Boolean(slowSaving) && savingRating === rating}
            onClick={() => onAnswer(rating)}
          />
        )
      })}
    </div>
  )
}
