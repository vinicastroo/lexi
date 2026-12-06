import { Check, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { Mascot, StatTile, StreakChip } from '@/components/domain'
import { Button, Chip, ErrorState, ProgressRing, Skeleton } from '@/components/ui'
import type { SessionSummary, StatsOverview } from '@/lib/api-types'
import type { DeckColor } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { Burst } from './Burst'
import { headlineKind, sessionFlags } from './logic'

export interface NextReview {
  /** When the next card is due; null when nothing is scheduled. */
  dueAt: string | null
  /** Cards still due right now. */
  remaining: number
}

export interface SessionViewProps {
  summaryStatus: 'loading' | 'error' | 'ready'
  summary?: SessionSummary
  /** Today's totals and the streak. `null` when they couldn't load: the streak chip and goal ring are left out. */
  overview?: StatsOverview | null
  next?: NextReview | null
  deckColor?: DeckColor
  /** Deterministic clock for "Next review in 3h". */
  now: Date
  /** Force the celebration off (the default follows the system's reduced motion setting). */
  reducedMotion?: boolean
  onBackToToday: () => void
  onStudyAnother: () => void
  onRetry: () => void
}

/** 3.2 Session complete: a short celebration, the session's numbers, the streak and what's next. */
export function SessionView({
  summaryStatus,
  summary,
  overview,
  next,
  deckColor,
  now,
  reducedMotion,
  onBackToToday,
  onStudyAnother,
  onRetry,
}: SessionViewProps) {
  const { t } = useTranslation('session')
  const format = useFormat()
  const ready = summaryStatus === 'ready' && summary
  const kind = ready ? headlineKind(summary) : 'empty'
  const flags = ready && overview ? sessionFlags(summary, overview) : null

  return (
    <div className="flex h-full min-h-0 flex-col items-center overflow-y-auto bg-bg px-6 py-10">
      <main className="m-auto flex w-full max-w-[720px] flex-col items-center gap-6 text-center">
        <div className="relative flex size-36 items-center justify-center">
          <Burst color={deckColor} disabled={reducedMotion} />
          <Mascot expression="cheer" size={144} className="relative" />
        </div>

        <div className="flex min-h-[3.25rem] flex-col items-center justify-center gap-3">
          {summaryStatus === 'loading' ? (
            <Skeleton className="h-10 w-80" />
          ) : (
            <h1
              className={cn(
                'max-w-[560px] font-display font-bold text-balance text-fg',
                kind === 'tough' ? 'text-heading' : 'text-hero',
              )}
            >
              {ready && kind === 'nice'
                ? t('headline.nice', { count: summary.reviews })
                : t(`headline.${kind === 'nice' ? 'empty' : kind}`)}
            </h1>
          )}
          {flags?.goalReachedNow ? (
            <Chip tone="success" icon={<Check size={14} strokeWidth={2} />}>
              {t('goal.reached')}
            </Chip>
          ) : null}
        </div>

        {summaryStatus === 'error' ? (
          <ErrorState
            className="w-full text-left"
            title={t('error.title')}
            description={t('error.body')}
            onRetry={onRetry}
          />
        ) : (
          <ul className="grid w-full grid-cols-4 gap-3 text-left">
            <Tile
              label={t('stats.reviewed')}
              value={ready ? format.number(summary.reviews) : null}
            />
            <Tile
              label={t('stats.accuracy')}
              value={
                ready
                  ? summary.accuracy === null
                    ? t('stats.noAccuracy')
                    : format.percent(summary.accuracy)
                  : null
              }
            />
            <Tile label={t('stats.time')} value={ready ? format.duration(summary.time_ms) : null} />
            <Tile
              label={t('stats.newLearned')}
              value={ready ? format.number(summary.new_learned) : null}
            />
          </ul>
        )}

        {overview || next ? (
          <section className="flex w-full items-center gap-5 rounded-lg border border-border bg-surface p-4 text-left">
            {overview ? (
              <ProgressRing
                size={80}
                value={overview.today.reviews}
                max={Math.max(1, overview.today.goal)}
                label={t('goal.ringLabel')}
              >
                <span className="font-display text-title font-bold text-fg tabular-nums">
                  {format.number(overview.today.reviews)}
                </span>
              </ProgressRing>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {overview ? (
                <>
                  <p className="text-body font-semibold text-fg">
                    {t('goal.title')}
                    <span className="font-medium text-fg-muted">
                      {' · '}
                      {t('goal.progress', {
                        done: overview.today.reviews,
                        goal: overview.today.goal,
                      })}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <StreakChip
                      days={overview.streak.current}
                      studiedToday={overview.streak.studied_today}
                    />
                    {flags?.streakExtended ? (
                      <Chip tone="streak" aria-label={t('streak.extendedLabel')}>
                        {t('streak.extended')}
                      </Chip>
                    ) : null}
                  </div>
                </>
              ) : null}
              {next ? (
                <p className="flex items-center gap-1.5 text-small text-fg-muted">
                  <Clock aria-hidden size={16} strokeWidth={1.75} />
                  {nextLine(next, now, (key, options) => t(key, { ...options }), format.interval)}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" size="lg" onClick={onBackToToday}>
            {t('actions.backToToday')}
          </Button>
          <Button variant="secondary" size="lg" onClick={onStudyAnother}>
            {t('actions.studyAnother')}
          </Button>
        </div>
      </main>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string | null }) {
  return (
    <li className="flex">
      <StatTile
        label={label}
        value={value ?? <Skeleton className="my-1 h-7 w-16" />}
        className="w-full items-start"
      />
    </li>
  )
}

function nextLine(
  next: NextReview,
  now: Date,
  t: (key: 'next.at' | 'next.more' | 'next.none', options?: Record<string, unknown>) => string,
  interval: (seconds: number) => string,
): string {
  if (next.remaining > 0) return t('next.more', { count: next.remaining })
  if (!next.dueAt) return t('next.none')
  const seconds = (new Date(next.dueAt).getTime() - now.getTime()) / 1000
  return t('next.at', { time: interval(Math.max(60, seconds)) })
}
