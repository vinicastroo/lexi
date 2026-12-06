import { useTranslation } from 'react-i18next'
import { CountsBar, DeckTile, DeckTileSkeleton, PageHeader, StreakChip } from '@/components/domain'
import { Button, ErrorState, ProgressRing, Skeleton } from '@/components/ui'
import type { DeckOut, StatsOverview } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'
import { decksByNextDue, greetingFor, TODAY_DECK_LIMIT, type TodayPlan } from './plan'
import { WelcomePanel, type WelcomePanelProps } from './WelcomePanel'

export interface TodayViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry?: () => void
  retrying?: boolean
  /** Local hour (0 to 23): picks the greeting. */
  hour: number
  overview?: StatsOverview
  /** Every deck (the grid shows the ones to study). */
  decks?: readonly DeckOut[]
  plan?: TodayPlan
  /** Cards due tomorrow, for "Up next". */
  tomorrow?: number
  /** Used by the first-time welcome. */
  welcome: WelcomePanelProps
  /** For "Next review in 3h". */
  now?: Date
  onStudyNow: () => void
  onAddCards: () => void
  onOpenDeck: (deckId: number) => void
  onSeeAllDecks: () => void
}

/** 1.1 · Today: greeting, streak, daily goal, the plan and the decks that need you. */
export function TodayView(props: TodayViewProps) {
  const { status, onRetry, retrying, hour, overview, decks, plan, welcome } = props
  const { t } = useTranslation('today')

  if (status === 'loading') return <TodaySkeleton hour={hour} />
  if (status === 'error' || !overview || !decks || !plan) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t(`greeting.${greetingFor(hour)}`)} />
        <ErrorState
          title={t('error.title')}
          description={t('error.description')}
          onRetry={onRetry}
          retrying={retrying}
        />
      </div>
    )
  }
  if (decks.length === 0) return <WelcomePanel {...welcome} />
  return <TodayReady {...props} overview={overview} decks={decks} plan={plan} />
}

type ReadyProps = TodayViewProps & {
  overview: StatsOverview
  decks: readonly DeckOut[]
  plan: TodayPlan
}

function TodayReady({
  hour,
  overview,
  decks,
  plan,
  tomorrow = 0,
  now,
  onStudyNow,
  onAddCards,
  onOpenDeck,
  onSeeAllDecks,
}: ReadyProps) {
  const { t } = useTranslation('today')
  const format = useFormat()
  const { streak, today } = overview
  const allDone = plan.total === 0
  const goalMet = today.goal_met || today.reviews >= today.goal
  const shown = (allDone ? decksByNextDue(decks) : plan.studyDecks).slice(0, TODAY_DECK_LIMIT)

  const streakLine = streak.at_risk
    ? t('streak.atRisk', { count: streak.current })
    : streak.studied_today && streak.current > 0
      ? t('streak.extended', { count: streak.current })
      : t('plan')

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t(`greeting.${greetingFor(hour)}`)}
        description={
          <span className={streak.at_risk ? 'font-medium text-warn-text' : undefined}>
            {streakLine}
          </span>
        }
        actions={<StreakChip days={streak.current} studiedToday={streak.studied_today} />}
      />

      <section
        aria-label={t('goal.label')}
        className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-surface p-6"
      >
        <ProgressRing
          value={today.reviews}
          max={Math.max(1, today.goal)}
          label={t('goal.label')}
          size={112}
          thickness={10}
        >
          <div className="flex flex-col items-center">
            <span className="font-display text-hero leading-none font-bold text-fg tabular-nums">
              {format.number(today.reviews)}
            </span>
            <span className="mt-1 text-caption text-fg-muted">
              {t('goal.of', { goal: format.number(today.goal) })}
            </span>
          </div>
        </ProgressRing>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {allDone ? (
            <>
              <h2 className="text-title font-semibold text-fg">{t('allDone.title')}</h2>
              <p className="text-body text-fg-muted">
                {plan.nextDueAt
                  ? t('allDone.next', { when: format.relative(plan.nextDueAt, now) })
                  : t('allDone.nothingScheduled')}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-title font-semibold text-fg">
                {goalMet
                  ? t('goal.met')
                  : t('goal.remaining', { count: Math.max(0, today.goal - today.reviews) })}
              </h2>
              <CountsBar new={plan.newCards} learning={plan.learning} review={plan.review} />
            </>
          )}
        </div>

        {allDone ? (
          <Button variant="primary" size="lg" onClick={onAddCards}>
            {t('addCards')}
          </Button>
        ) : (
          <Button variant="primary" size="lg" onClick={onStudyNow}>
            {t('studyNow', { count: plan.total })}
          </Button>
        )}
      </section>

      <section aria-labelledby="today-decks" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="today-decks" className="text-title font-semibold text-fg">
            {allDone ? t('decks.titleAll') : t('decks.title')}
          </h2>
          <Button variant="ghost" size="sm" onClick={onSeeAllDecks}>
            {t('decks.seeAll', { count: decks.length })}
          </Button>
        </div>
        {shown.length > 0 ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
            {shown.map((deck) => (
              <li key={deck.id} className="flex min-w-0">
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
        ) : null}
        {tomorrow > 0 ? (
          <p className="text-small text-fg-muted">{t('upNext', { count: tomorrow })}</p>
        ) : null}
      </section>
    </div>
  )
}

/** Same layout as the ready state: greeting, the goal card and three tiles. */
function TodaySkeleton({ hour }: { hour: number }) {
  const { t } = useTranslation('today')
  const { t: tc } = useTranslation('common')
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <PageHeader
        title={t(`greeting.${greetingFor(hour)}`)}
        description={
          <span
            aria-hidden
            className="inline-block h-5 w-48 animate-pulse rounded-md bg-fill-2 align-middle motion-reduce:animate-none"
          />
        }
        actions={<Skeleton className="h-7 w-32 rounded-full" />}
      />
      <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-surface p-6">
        <Skeleton className="size-28 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-5 w-64" />
        </div>
        <Skeleton className="h-12 w-40" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {[0, 1, 2].map((index) => (
            <DeckTileSkeleton key={index} />
          ))}
        </div>
      </div>
      <span role="status" className="sr-only">
        {tc('status.loading')}
      </span>
    </div>
  )
}
