import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { toast } from '@/components/ui'
import { CardEditorDialog } from '@/features/card-editor'
import { GenerateDialog } from '@/features/ai'
import {
  invalidateStudyData,
  useDeckCardsQuery,
  useDeckQuery,
  useDeleteCard,
  useDeleteDeck,
  useExportDeck,
  useImportCards,
  useRestoreCard,
  type CardSort,
} from '@/features/decks/queries'
import { NewDeckDialog } from '@/features/decks/NewDeckDialog'
import { errorMessage } from '@/i18n/errors'
import { ApiError } from '@/lib/api'
import { useHotkeys } from '@/lib/hotkeys'
import { estimateRows } from './card-state'
import { DeckView } from './DeckView'
import { DeleteDeckDialog } from './DeleteDeckDialog'
import { downloadBlob } from './download'
import { ImportDialog, type ImportState } from './ImportDialog'

const SEARCH_DEBOUNCE_MS = 250

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** 2.2 · Deck: queries, card actions with Undo, import and export, dialogs and shortcuts. */
export function DeckPage() {
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  const navigate = useNavigate()
  const client = useQueryClient()
  const params = useParams()
  const deckId = Number(params.deckId)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const searchInput = useCallback((element: HTMLInputElement | null) => {
    searchRef.current = element
  }, [])
  const importInputRef = useRef<HTMLInputElement>(null)

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<CardSort>('next_review')
  const query = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS)

  const deck = useDeckQuery(deckId)
  const cards = useDeckCardsQuery(deckId, { q: query, sort })
  const deleteCard = useDeleteCard()
  const restoreCard = useRestoreCard()
  const deleteDeck = useDeleteDeck()
  const importCards = useImportCards(deckId)
  const exportDeck = useExportDeck()

  const [editor, setEditor] = useState<{ open: boolean; cardId?: number }>({ open: false })
  const [editDeckOpen, setEditDeckOpen] = useState(false)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [importState, setImportState] = useState<ImportState | null>(null)

  const notFound =
    !Number.isInteger(deckId) ||
    deckId < 1 ||
    (deck.error instanceof ApiError && deck.error.status === 404)
  const status = notFound ? 'notFound' : deck.data ? 'ready' : deck.isError ? 'error' : 'loading'

  const items = useMemo(() => cards.data?.pages.flatMap((page) => page.items) ?? [], [cards.data])
  const total = cards.data?.pages[0]?.total ?? 0
  const cardsStatus = cards.data ? 'ready' : cards.isError ? 'error' : 'loading'

  const dialogOpen =
    editor.open || editDeckOpen || generateOpen || deleteOpen || importState !== null
  useHotkeys(
    {
      '/': () => searchRef.current?.focus(),
      n: () => setEditor({ open: true }),
    },
    { enabled: status === 'ready' && !dialogOpen },
  )

  const handleDeleteCard = (cardId: number) => {
    deleteCard.mutate(cardId, {
      onSuccess: () =>
        toast.success(t('toast.cardDeleted'), {
          action: {
            label: tc('buttons.undo'),
            onClick: () =>
              restoreCard.mutate(cardId, {
                onSuccess: () => toast.success(t('toast.cardRestored')),
                onError: (error) => toast.error(errorMessage(tc, error)),
              }),
          },
        }),
      onError: (error) => toast.error(errorMessage(tc, error)),
    })
  }

  const handleImport = async (file: File) => {
    const rows = estimateRows(await file.text().catch(() => ''))
    setImportState({ phase: 'importing', fileName: file.name, rows })
    importCards.mutate(file, {
      onSuccess: (result) => setImportState({ phase: 'done', fileName: file.name, result }),
      onError: (error) =>
        setImportState({ phase: 'error', fileName: file.name, message: errorMessage(tc, error) }),
    })
  }

  const handleExport = () => {
    exportDeck.mutate(
      { deckId, fallbackName: `${deck.data?.name ?? 'deck'}.csv` },
      {
        onSuccess: ({ blob, filename }) => {
          downloadBlob(blob, filename)
          toast.success(t('toast.exported', { file: filename }))
        },
        onError: (error) => toast.error(errorMessage(tc, error)),
      },
    )
  }

  const handleDeleteDeck = () => {
    deleteDeck.mutate(deckId, {
      onSuccess: () => {
        setDeleteOpen(false)
        toast.success(t('toast.deckDeleted', { name: deck.data?.name ?? '' }))
        navigate('/decks')
      },
      onError: (error) => {
        setDeleteOpen(false)
        toast.error(errorMessage(tc, error))
      },
    })
  }

  return (
    <>
      <DeckView
        status={status}
        onRetry={() => void deck.refetch()}
        retrying={deck.isFetching}
        deck={deck.data}
        cards={{
          status: cardsStatus,
          items,
          total,
          hasMore: cards.hasNextPage,
          loadingMore: cards.isFetchingNextPage,
          onRetry: () => void cards.refetch(),
          onLoadMore: () => void cards.fetchNextPage(),
        }}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
        searchInput={searchInput}
        exporting={exportDeck.isPending}
        onBack={() => navigate('/decks')}
        onStudy={() => navigate(`/study?deck=${deckId}`)}
        onAddCard={() => setEditor({ open: true })}
        onOpenCard={(cardId) => setEditor({ open: true, cardId })}
        onDeleteCard={handleDeleteCard}
        onEditDeck={() => setEditDeckOpen(true)}
        onGenerate={() => setGenerateOpen(true)}
        onImportFile={(file) => void handleImport(file)}
        onExport={handleExport}
        onDeleteDeck={() => setDeleteOpen(true)}
      />
      {deck.data ? (
        <>
          <CardEditorDialog
            open={editor.open}
            onOpenChange={(open) => setEditor((current) => ({ ...current, open }))}
            deckId={deckId}
            cardId={editor.cardId}
            onSaved={() => void invalidateStudyData(client)}
            onDeleted={() => void invalidateStudyData(client)}
          />
          <NewDeckDialog open={editDeckOpen} onOpenChange={setEditDeckOpen} deck={deck.data} />
          <GenerateDialog
            open={generateOpen}
            onOpenChange={setGenerateOpen}
            deckId={deckId}
            onAdded={() => void invalidateStudyData(client)}
          />
          <DeleteDeckDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            deckName={deck.data.name}
            cardCount={deck.data.counts.total}
            loading={deleteDeck.isPending}
            onConfirm={handleDeleteDeck}
          />
        </>
      ) : null}
      <ImportDialog
        state={importState}
        onClose={() => setImportState(null)}
        onPickAnother={() => {
          setImportState(null)
          importInputRef.current?.click()
        }}
      />
    </>
  )
}
