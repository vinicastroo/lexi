import { useCallback, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useHotkeys } from '@/lib/hotkeys'
import { parseSessionState } from './logic'
import { useOverviewQuery } from '../stats/queries'
import { useStudyNextQuery } from '../study/queries'
import { useSessionSummaryQuery } from './queries'
import { SessionView, type NextReview } from './SessionView'

/** 3.2 Session complete (route /study/done). Without the router state it was opened directly: back to Today. */
export function SessionPage() {
  const { state } = useLocation()
  const parsed = parseSessionState(state)
  if (!parsed) return <Navigate to="/" replace />
  return <SessionScreen {...parsed} />
}

function SessionScreen({
  since,
  deckId,
  deckColor,
}: NonNullable<ReturnType<typeof parseSessionState>>) {
  const navigate = useNavigate()
  const [now] = useState(() => new Date())
  const summary = useSessionSummaryQuery(since, deckId)
  const overview = useOverviewQuery()
  const nextQuery = useStudyNextQuery(deckId)

  const next: NextReview | null = nextQuery.data
    ? {
        dueAt: nextQuery.data.next_due_at,
        remaining:
          nextQuery.data.counts.new + nextQuery.data.counts.learning + nextQuery.data.counts.review,
      }
    : null

  const back = useCallback(() => void navigate('/'), [navigate])
  // Enter goes back to Today unless a button has focus (then Enter activates that button).
  useHotkeys({
    escape: back,
    enter: (event) => {
      if (!(event.target instanceof HTMLButtonElement)) back()
    },
  })

  return (
    <SessionView
      summaryStatus={summary.isError ? 'error' : summary.data ? 'ready' : 'loading'}
      summary={summary.data}
      overview={overview.data ?? null}
      next={next}
      deckColor={deckColor}
      now={now}
      onBackToToday={back}
      onStudyAnother={() => void navigate('/decks')}
      onRetry={() => void summary.refetch()}
    />
  )
}
