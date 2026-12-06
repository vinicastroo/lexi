import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useSettingsQuery } from '@/features/today/queries'
import { useFormat } from '@/lib/use-format'
import { useLibraryQuery } from './queries'
import { LibraryView } from './LibraryView'
import type { LibraryLevelFilter } from './sections'
import { useInstallWithFeedback } from './use-install'

/** 2.5 · Library: the level filter starts at the learner's level from Settings. */
export function LibraryPage() {
  const navigate = useNavigate()
  const { lang } = useFormat()
  const library = useLibraryQuery(lang)
  const settings = useSettingsQuery()
  const { install, installingKey } = useInstallWithFeedback()
  const [picked, setPicked] = useState<LibraryLevelFilter | null>(null)

  // Wait for the settings (they answer in milliseconds) so the filter doesn't jump after the first paint.
  const settingsPending = settings.isPending && !settings.isError
  const level: LibraryLevelFilter = picked ?? settings.data?.level ?? 'all'
  const status = library.data && !settingsPending ? 'ready' : library.isError ? 'error' : 'loading'

  return (
    <LibraryView
      status={status}
      onRetry={() => void library.refetch()}
      retrying={library.isFetching}
      decks={library.data}
      level={level}
      onLevelChange={setPicked}
      addingKey={installingKey}
      onAdd={install}
      onOpenDeck={(deckId) => navigate(`/decks/${deckId}`)}
    />
  )
}
