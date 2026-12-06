import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { GenerateDialog } from '@/features/ai'
import { useLibraryQuery } from '@/features/library/queries'
import { useInstallWithFeedback } from '@/features/library/use-install'
import { useSettingsQuery } from '@/features/today/queries'
import { useHotkeys } from '@/lib/hotkeys'
import { TOPICS, type Level } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import type { DeckLevelFilter } from './filter'
import { DecksView } from './DecksView'
import { NewDeckDialog } from './NewDeckDialog'
import { invalidateStudyData, useDecksQuery } from './queries'

const HIGHLIGHT_MS = 3000

/** 2.1 · Decks: queries, filters, the New deck dialog and shortcuts around the view. */
export function DecksPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const { lang } = useFormat()
  const decks = useDecksQuery()
  const settings = useSettingsQuery()
  const noDecks = decks.data?.length === 0
  const library = useLibraryQuery(lang, { enabled: noDecks })
  const { install, installingKey } = useInstallWithFeedback()
  const searchRef = useRef<HTMLInputElement | null>(null)
  const searchInput = useCallback((element: HTMLInputElement | null) => {
    searchRef.current = element
  }, [])

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState<DeckLevelFilter>('all')
  const [grouped, setGrouped] = useState(false)
  const [pickedLevel, setPickedLevel] = useState<Level | null>(null)
  const [highlightId, setHighlightId] = useState<number | null>(null)
  const [newDeckOpen, setNewDeckOpen] = useState(false)
  const [generateOpen, setGenerateOpen] = useState(false)

  const welcomeLevel = pickedLevel ?? settings.data?.level ?? 'intermediate'
  const starters = useMemo(
    () =>
      (library.data ?? [])
        .filter((deck) => deck.level === welcomeLevel)
        .sort((a, b) => TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic)),
    [library.data, welcomeLevel],
  )

  // The deck we just made: show it, outlined, then let the outline go.
  useEffect(() => {
    if (highlightId === null) return
    document.getElementById(`deck-${highlightId}`)?.scrollIntoView({ block: 'nearest' })
    const timer = window.setTimeout(() => setHighlightId(null), HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [highlightId, decks.data])

  const dialogOpen = newDeckOpen || generateOpen
  useHotkeys(
    {
      '/': () => searchRef.current?.focus(),
      n: () => setNewDeckOpen(true),
    },
    { enabled: !dialogOpen },
  )

  const status = decks.data ? 'ready' : decks.isError ? 'error' : 'loading'

  return (
    <>
      <DecksView
        status={status}
        onRetry={() => void decks.refetch()}
        retrying={decks.isFetching}
        decks={decks.data}
        search={search}
        onSearchChange={setSearch}
        level={levelFilter}
        onLevelChange={setLevelFilter}
        grouped={grouped}
        onGroupedChange={setGrouped}
        highlightId={highlightId}
        searchInput={searchInput}
        welcome={{
          level: welcomeLevel,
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
        onOpenDeck={(deckId) => navigate(`/decks/${deckId}`)}
        onNewDeck={() => setNewDeckOpen(true)}
        onBrowseLibrary={() => navigate('/library')}
        onGenerate={() => setGenerateOpen(true)}
      />
      <NewDeckDialog
        open={newDeckOpen}
        onOpenChange={setNewDeckOpen}
        onSaved={(deck) => {
          setSearch('')
          setLevelFilter('all')
          setHighlightId(deck.id)
        }}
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
