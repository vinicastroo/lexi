import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { useActivityQuery, useForecastQuery, useHardestQuery, useOverviewQuery } from './queries'
import { StatsView, type Resource } from './StatsView'

function toResource<T>(query: {
  data: T | undefined
  isError: boolean
  refetch: () => unknown
}): Resource<T> {
  const retry = () => void query.refetch()
  if (query.data !== undefined) return { status: 'ready', data: query.data, onRetry: retry }
  return { status: query.isError ? 'error' : 'loading', onRetry: retry }
}

/** 4.1 Stats (route /stats, inside the app shell). Four queries, each shown as soon as it answers. */
export function StatsPage() {
  const navigate = useNavigate()
  const overview = useOverviewQuery()
  const activity = useActivityQuery()
  const forecast = useForecastQuery()
  const hardest = useHardestQuery()
  const studyNow = useCallback(() => void navigate('/study'), [navigate])

  return (
    <StatsView
      overview={toResource(overview)}
      activity={toResource(activity)}
      forecast={toResource(forecast)}
      hardest={toResource(hardest)}
      onStudyNow={studyNow}
    />
  )
}
