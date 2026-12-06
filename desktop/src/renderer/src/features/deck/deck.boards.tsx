/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local helpers */
import type { ReactNode } from 'react'
import type { Board } from '@/boards/types'
import { DeckView, type CardListState, type DeckViewProps } from './DeckView'
import { DeleteDeckDialog } from './DeleteDeckDialog'
import { ImportDialog, type ImportState } from './ImportDialog'
import { DECK, LONG_CARDS, LONG_DECK_NAME, cardsFixture, deckFixture } from './fixtures'
import { toast } from '@/components/ui'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

const SECTION = '2.2 · Deck'
const noop = () => undefined
const NOW = new Date('2026-12-06T12:00:00Z')

function cards(overrides: Partial<CardListState> = {}): CardListState {
  const items = cardsFixture(15)
  return {
    status: 'ready',
    items,
    total: items.length,
    hasMore: false,
    onLoadMore: noop,
    ...overrides,
  }
}

function deckProps(overrides: Partial<DeckViewProps> = {}): DeckViewProps {
  return {
    status: 'ready',
    deck: DECK,
    cards: cards(),
    search: '',
    onSearchChange: noop,
    sort: 'next_review',
    onSortChange: noop,
    now: NOW,
    onBack: noop,
    onStudy: noop,
    onAddCard: noop,
    onOpenCard: noop,
    onDeleteCard: noop,
    onEditDeck: noop,
    onGenerate: noop,
    onImportFile: noop,
    onExport: noop,
    onDeleteDeck: noop,
    ...overrides,
  }
}

function board(id: string, state: string, props: () => Partial<DeckViewProps>): Board {
  return {
    id: `2.2-deck-${id}`,
    title: `2.2 · Deck · ${state}`,
    section: SECTION,
    layout: 'app',
    nav: 'decks',
    render: () => <DeckView {...deckProps(props())} />,
  }
}

function dialog(id: string, state: string, render: () => ReactNode): Board {
  return {
    id: `2.2-deck-${id}`,
    title: `2.2 · Deck · ${state}`,
    section: SECTION,
    layout: 'dialog',
    render,
  }
}

function CardDeletedToast() {
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  useEffect(() => {
    const id = toast.success(t('toast.cardDeleted'), {
      duration: Infinity,
      action: { label: tc('buttons.undo'), onClick: noop },
    })
    return () => {
      toast.dismiss(id)
    }
  }, [t, tc])
  return null
}

const nothingDue = deckFixture({
  id: 1,
  name: 'Job interview English',
  total: 15,
  reviewDue: 0,
  learningDue: 0,
  newCards: 0,
  learning: 0,
  mature: 6,
  nextDueAt: '2026-12-06T14:00:00Z',
})

const many = cardsFixture(100)
const importResult: ImportState = {
  phase: 'done',
  fileName: 'phrasal-verbs.csv',
  result: {
    imported: 118,
    skipped: 2,
    errors: [
      { line: 14, message: 'Duplicate: “bring up” is already in this deck', reason: 'duplicate' },
      { line: 87, message: 'Missing the meaning (second column)', reason: 'invalid' },
    ],
  },
}

export const boards: Board[] = [
  board('default', 'default', () => ({})),
  board('empty-first-time', 'empty first time', () => ({
    deck: deckFixture({
      id: 1,
      name: 'Podcast words',
      topic: null,
      level: null,
      description: null,
      total: 0,
      newCards: 0,
      reviewDue: 0,
      learningDue: 0,
      learning: 0,
      mature: 0,
    }),
    cards: cards({ items: [], total: 0 }),
  })),
  board('filtered-to-nothing', 'filtered to nothing', () => ({
    search: 'bring up',
    cards: cards({ items: [], total: 0 }),
  })),
  board('nothing-due', 'nothing due', () => ({ deck: nothingDue })),
  board('one-card', 'one card', () => ({
    deck: deckFixture({
      id: 1,
      name: 'Podcast words',
      topic: null,
      level: null,
      total: 1,
      newCards: 1,
      reviewDue: 0,
      learningDue: 0,
      learning: 0,
      mature: 0,
    }),
    cards: cards({ items: cardsFixture(1), total: 1 }),
  })),
  board('many', 'many', () => ({
    deck: deckFixture({
      id: 1,
      name: LONG_DECK_NAME,
      total: 1200,
      reviewDue: 34,
      learningDue: 0,
      newCards: 5,
      learning: 12,
      mature: 600,
    }),
    cards: cards({ items: many, total: 1200, hasMore: true }),
  })),
  board('very-long-text', 'very long text', () => ({
    deck: deckFixture({
      id: 1,
      name: LONG_DECK_NAME,
      total: 1234,
      reviewDue: 34,
      learningDue: 0,
      newCards: 5,
      learning: 12,
      mature: 600,
    }),
    cards: cards({ items: LONG_CARDS, total: 1234, hasMore: true }),
  })),
  board('missing-optional', 'missing optional', () => ({
    cards: cards({
      items: cardsFixture(6).map((c, i) => ({
        ...c,
        example: null,
        phonetic: i % 2 ? null : c.phonetic,
      })),
    }),
  })),
  board('first-load', 'first load', () => ({
    status: 'loading',
    deck: undefined,
    cards: cards({ status: 'loading', items: [] }),
  })),
  board('error', 'couldn’t load', () => ({ status: 'error', deck: undefined })),
  board('cards-error', 'couldn’t load cards', () => ({
    cards: cards({ status: 'error', items: [] }),
  })),
  board('not-found', 'deck not found', () => ({ status: 'notFound', deck: undefined })),
  dialog('import-progress', 'importing', () => (
    <ImportDialog
      asPanel
      onClose={noop}
      onPickAnother={noop}
      state={{ phase: 'importing', fileName: 'phrasal-verbs.csv', rows: 120 }}
    />
  )),
  dialog('import-result', 'import result', () => (
    <ImportDialog asPanel onClose={noop} onPickAnother={noop} state={importResult} />
  )),
  dialog('import-error', 'import failed', () => (
    <ImportDialog
      asPanel
      onClose={noop}
      onPickAnother={noop}
      state={{
        phase: 'error',
        fileName: 'notes.csv',
        message: 'Couldn’t read that CSV file. Check the columns and try again.',
      }}
    />
  )),
  dialog('delete', 'delete deck', () => (
    <DeleteDeckDialog
      asPanel
      open
      onOpenChange={noop}
      onConfirm={noop}
      deckName="Meetings, emails and interviews"
      cardCount={1234}
    />
  )),
  {
    id: '2.2-deck-card-deleted',
    title: '2.2 · Deck · card deleted',
    section: SECTION,
    layout: 'app',
    nav: 'decks',
    render: () => (
      <>
        <DeckView {...deckProps()} />
        <CardDeletedToast />
      </>
    ),
  },
]
