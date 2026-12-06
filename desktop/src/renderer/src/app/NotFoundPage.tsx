import { useTranslation } from 'react-i18next'
import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { Mascot } from '@/components/domain'
import { EmptyState } from '@/components/ui'

export function NotFoundPage() {
  const { t } = useTranslation('app')
  return (
    <main className="grid h-full place-items-center bg-bg p-8">
      <EmptyState
        mascot="think"
        title={t('notFound.title')}
        description={t('notFound.body')}
        actions={
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover"
          >
            {t('notFound.back')}
          </Link>
        }
      />
    </main>
  )
}

/** Route errors (a screen threw while rendering). */
export function RouteError() {
  const { t } = useTranslation('app')
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  return (
    <main className="grid h-full place-items-center bg-bg p-8">
      <EmptyState
        illustration={<Mascot expression="wow" size={112} className="mb-2" />}
        title={t('crash.title')}
        description={t('crash.body')}
        actions={
          <button
            type="button"
            className="inline-flex h-10 cursor-pointer items-center rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover"
            onClick={() => window.location.reload()}
          >
            {t('crash.reload')}
          </button>
        }
      />
    </main>
  )
}
