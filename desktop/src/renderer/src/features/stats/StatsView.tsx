import { Flame } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader, StatTile } from '@/components/domain'
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import type { ActivityDay, ForecastDay, HardCard, StatsOverview } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'
import { ForecastChart } from './Forecast'
import { HardestList } from './HardestList'
import { ActivityHeatmap } from './Heatmap'
import { isEmptyStats } from './heatmap'

/** One independently loaded piece of the page. */
export interface Resource<T> {
  status: 'loading' | 'error' | 'ready'
  data?: T
  onRetry?: () => void
}

export interface StatsViewProps {
  overview: Resource<StatsOverview>
  activity: Resource<ActivityDay[]>
  forecast: Resource<ForecastDay[]>
  hardest: Resource<HardCard[]>
  onStudyNow: () => void
}

/** 4.1 Stats: tiles, activity heatmap, upcoming reviews and the hardest cards. Each section loads and fails alone. */
export function StatsView({ overview, activity, forecast, hardest, onStudyNow }: StatsViewProps) {
  const { t } = useTranslation('stats')
  const empty = overview.status === 'ready' && overview.data ? isEmptyStats(overview.data) : false

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <Tiles overview={overview} />
      {empty ? (
        <section className="rounded-lg border border-border bg-surface">
          <EmptyState
            mascot="think"
            title={t('empty.title')}
            description={t('empty.body')}
            actions={
              <Button variant="primary" onClick={onStudyNow}>
                {t('empty.action')}
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 min-[1100px]:grid-cols-2">
            <Section
              title={t('activity.title')}
              subtitle={t('activity.subtitle')}
              resource={activity}
              errorTitle={t('activity.error')}
              skeleton={<Skeleton className="h-[236px] w-full" />}
            >
              {(days) => <ActivityHeatmap days={days} />}
            </Section>
            <Section
              title={t('forecast.title')}
              subtitle={t('forecast.subtitle')}
              resource={forecast}
              errorTitle={t('forecast.error')}
              skeleton={<Skeleton className="h-[208px] w-full" />}
            >
              {(days) => <ForecastChart days={days} />}
            </Section>
          </div>
          <Section
            title={t('hardest.title')}
            subtitle={t('hardest.subtitle')}
            resource={hardest}
            errorTitle={t('hardest.error')}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            }
          >
            {(cards) => <HardestList cards={cards} />}
          </Section>
        </>
      )}
    </div>
  )
}

function Section<T>({
  title,
  subtitle,
  resource,
  errorTitle,
  skeleton,
  children,
}: {
  title: string
  subtitle: string
  resource: Resource<T>
  errorTitle: string
  skeleton: ReactNode
  children: (data: T) => ReactNode
}) {
  const { t } = useTranslation('stats')
  const heading = useId()
  return (
    <section
      aria-labelledby={heading}
      aria-busy={resource.status === 'loading' || undefined}
      className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-5"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h2 id={heading} className="text-title font-semibold text-fg">
          {title}
        </h2>
        <p className="text-small text-fg-muted">{subtitle}</p>
      </header>
      {resource.status === 'loading' ? skeleton : null}
      {resource.status === 'error' ? (
        <ErrorState
          title={errorTitle}
          description={t('errorBody')}
          onRetry={resource.onRetry}
          className="border-0 p-0"
        />
      ) : null}
      {resource.status === 'ready' && resource.data ? children(resource.data) : null}
    </section>
  )
}

function Tiles({ overview }: { overview: Resource<StatsOverview> }) {
  const { t } = useTranslation('stats')
  const format = useFormat()

  if (overview.status === 'loading') {
    return (
      <div aria-busy className="grid grid-cols-2 gap-4 min-[1100px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[132px] rounded-lg" />
        ))}
      </div>
    )
  }
  if (overview.status === 'error' || !overview.data) {
    return (
      <ErrorState
        title={t('overviewError')}
        description={t('errorBody')}
        onRetry={overview.onRetry}
      />
    )
  }

  const { streak, today, retention, cards } = overview.data
  const dash = t('tiles.none')
  return (
    <ul className="grid grid-cols-2 gap-4 min-[1100px]:grid-cols-4">
      <TileItem>
        <StatTile
          label={t('tiles.streak')}
          icon={<Flame size={16} strokeWidth={1.75} className="text-streak" />}
          value={format.number(streak.current)}
          hint={t('tiles.streakBest', { count: streak.best })}
        />
      </TileItem>
      <TileItem>
        <StatTile
          label={t('tiles.reviewsToday')}
          value={format.number(today.reviews)}
          hint={t('tiles.reviewsGoal', { goal: today.goal })}
        />
      </TileItem>
      <TileItem>
        <StatTile
          label={t('tiles.retention')}
          value={retention.rate === null ? dash : format.percent(retention.rate)}
          hint={
            retention.rate === null
              ? t('tiles.retentionNeeds')
              : t('tiles.retentionHint', { count: retention.sample })
          }
        />
      </TileItem>
      <TileItem>
        <StatTile
          label={t('tiles.cards')}
          value={format.number(cards.total)}
          hint={
            <span className="flex flex-col">
              <span>
                {format.number(cards.new)} {t('cardStates.new')} · {format.number(cards.learning)}{' '}
                {t('cardStates.learning')}
              </span>
              <span>
                {format.number(cards.young)} {t('cardStates.young')} · {format.number(cards.mature)}{' '}
                {t('cardStates.mature')}
              </span>
            </span>
          }
        />
      </TileItem>
    </ul>
  )
}

function TileItem({ children }: { children: ReactNode }) {
  return <li className="flex flex-col [&>*]:flex-1">{children}</li>
}
