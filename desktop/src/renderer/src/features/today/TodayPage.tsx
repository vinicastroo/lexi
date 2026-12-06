import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { GenerateDialog } from '@/features/ai'
import { NewDeckDialog } from '@/features/decks'
import { invalidateStudyData, useDecksQuery } from '@/features/decks/queries'
import { useLibraryQuery } from '@/features/library/queries'
import { useInstallWithFeedback } from '@/features/library/use-install'
import { TOPICS, type Level } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { buildPlan, dueTomorrow } from './plan'
import { useForecastQuery, useOverviewQuery, useSettingsQuery } from './queries'
import { TodayView } from './TodayView'

/** 1.1 · Today: wires the queries, the first-time starters and the dialogs into the view. */
export function TodayPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const { lang } = useFormat()
  const overview = useOverviewQuery()
  const decks = useDecksQuery()
  const forecast = useForecastQuery(2)
  const settings = useSettingsQuery()
  const noDecks = decks.data?.length === 0
  const library = useLibraryQuery(lang, { enabled: noDecks })
  const { install, installingKey } = useInstallWithFeedback()
  const [pickedLevel, setPickedLevel] = useState<Level | null>(null)
  const [newDeckOpen, setNewDeckOpen] = useState(false)
  const [generateOpen, setGenerateOpen] = useState(false)

  const level = pickedLevel ?? settings.data?.level ?? 'intermediate'
  const status =
    overview.data && decks.data ? 'ready' : overview.isError || decks.isError ? 'error' : 'loading'

  const plan = useMemo(
    () =>
      overview.data && decks.data
        ? buildPlan(decks.data, overview.data, settings.data?.new_cards_per_day)
        : undefined,
    [overview.data, decks.data, settings.data?.new_cards_per_day],
  )

  const starters = useMemo(() => {
    const ofLevel = (library.data ?? []).filter((deck) => deck.level === level)
    return ofLevel.sort((a, b) => TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic))
  }, [library.data, level])

  return (
    <>
      <TodayView
        status={status}
        onRetry={() => {
          void overview.refetch()
          void decks.refetch()
        }}
        retrying={overview.isFetching || decks.isFetching}
        hour={new Date().getHours()}
        overview={overview.data}
        decks={decks.data}
        plan={plan}
        tomorrow={dueTomorrow(forecast.data)}
        now={new Date(decks.dataUpdatedAt)}
        welcome={{
          level,
          onLevelChange: setPickedLevel,
          starters,
          startersStatus: library.data ? 'ready' : library.isError ? 'error' : 'loading',
          onRetryStarters: () => void library.refetch(),
          addingKey: installingKey,
          onAdd: install,
          onBrowseLibrary: () => navigate('/library'),
          onCreateDeck: () => setNewDeckOpen(true),
          onGenerate: () => setGenerateOpen(true),
        }}
        onStudyNow={() => navigate('/study')}
        onAddCards={() => navigate('/library')}
        onOpenDeck={(deckId) => navigate(`/decks/${deckId}`)}
        onSeeAllDecks={() => navigate('/decks')}
      />
      <NewDeckDialog
        open={newDeckOpen}
        onOpenChange={setNewDeckOpen}
        onSaved={(deck) => navigate(`/decks/${deck.id}`)}
      />
      <GenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onAdded={({ deckId }) => {
          void invalidateStudyData(client)
          navigate(`/decks/${deckId}`)
        }}
      />
    </>
  )
}
