import type { Board } from '@/boards/types'
import { libraryFixture } from '../library/fixtures'
import { DeckFormDialog, type DeckFormDialogProps } from './DeckFormDialog'
import { DecksView, type DecksViewProps } from './DecksView'
import {
  CUSTOM_DECK,
  DECKS_DEFAULT,
  EMPTY_DECK,
  LONG_DECK_NAME,
  LONG_PT_DECK_NAME,
  deckFixture,
  manyDecks,
} from './fixtures'

const SECTION = '2.1 · Decks'
const noop = () => undefined

function decksProps(overrides: Partial<DecksViewProps> = {}): DecksViewProps {
  return {
    status: 'ready',
    decks: DECKS_DEFAULT,
    search: '',
    onSearchChange: noop,
    level: 'all',
    onLevelChange: noop,
    grouped: false,
    onGroupedChange: noop,
    welcome: {
      level: 'intermediate',
      onLevelChange: noop,
      starters: libraryFixture().filter((deck) => deck.level === 'intermediate'),
      startersStatus: 'ready',
      onAdd: noop,
      onBrowseLibrary: noop,
      onCreateDeck: noop,
      onGenerate: noop,
    },
    onOpenDeck: noop,
    onNewDeck: noop,
    onBrowseLibrary: noop,
    onGenerate: noop,
    ...overrides,
  }
}

function board(id: string, state: string, props: () => Partial<DecksViewProps>): Board {
  return {
    id: `2.1-decks-${id}`,
    title: `2.1 · Decks · ${state}`,
    section: SECTION,
    layout: 'app',
    nav: 'decks',
    render: () => <DecksView {...decksProps()} {...props()} />,
  }
}

function dialog(id: string, state: string, props: Partial<DeckFormDialogProps>): Board {
  return {
    id: `2.1-new-deck-${id}`,
    title: `2.1 · New deck · ${state}`,
    section: SECTION,
    layout: 'dialog',
    render: () => (
      <DeckFormDialog open asPanel mode="create" onOpenChange={noop} onSubmit={noop} {...props} />
    ),
  }
}

const longNames = [
  deckFixture({ id: 1, name: LONG_DECK_NAME, total: 9999, reviewDue: 1234, learningDue: 0 }),
  deckFixture({ id: 2, name: LONG_PT_DECK_NAME, level: 'advanced', total: 1234, newCards: 15 }),
  deckFixture({
    id: 3,
    name: 'Supercalifragilisticexpialidocious-vocabulary-without-any-spaces-at-all',
    topic: 'science',
    level: 'basic',
  }),
]

export const boards: Board[] = [
  board('default', 'default', () => ({})),
  {
    id: '2.1-decks-empty-first-time',
    title: '2.1 · Decks · empty first time',
    section: SECTION,
    layout: 'app',
    nav: 'decks',
    render: () => <DecksView {...decksProps({ decks: [] })} />,
  },
  board('filtered-to-nothing', 'filtered to nothing', () => ({ search: 'idioms' })),
  board('one-deck', 'one deck', () => ({ decks: [DECKS_DEFAULT[1] ?? EMPTY_DECK] })),
  board('few-decks', 'few decks', () => ({ decks: DECKS_DEFAULT.slice(0, 3) })),
  board('many', 'many', () => ({ decks: manyDecks(60) })),
  board('very-long-text', 'very long text', () => ({ decks: longNames })),
  board('missing-optional', 'missing optional', () => ({
    decks: [CUSTOM_DECK, EMPTY_DECK, { ...CUSTOM_DECK, id: 30, name: 'Words I heard today' }],
  })),
  board('grouped', 'grouped by environment', () => ({ grouped: true })),
  board('level-filter', 'filtered by level', () => ({ level: 'advanced' })),
  board('first-load', 'first load', () => ({ status: 'loading', decks: undefined })),
  board('error', 'couldn’t load', () => ({ status: 'error', decks: undefined })),
  board('refresh', 'refresh in place', () => ({ retrying: true })),
  board('created', 'created just now', () => ({ highlightId: 3 })),
  dialog('default', 'default', {}),
  dialog('environment', 'environment picked', {
    initialValues: {
      name: 'Phrasal verbs for remote meetings',
      topic: 'work',
      level: 'intermediate',
      cover: 'work',
      color: 'sky',
    },
  }),
  dialog('saving', 'saving', {
    saving: true,
    initialValues: { name: 'Podcast words', cover: 'music', color: 'rose' },
  }),
  dialog('error', 'couldn’t save', {
    initialValues: { name: 'Podcast words', cover: 'music', color: 'rose', level: 'basic' },
    errorMessage: 'Couldn’t reach Lexi’s engine. Try again.',
  }),
  {
    id: '2.1-new-deck-edit',
    title: '2.1 · New deck · edit mode',
    section: SECTION,
    layout: 'dialog',
    render: () => (
      <DeckFormDialog
        open
        asPanel
        mode="edit"
        onOpenChange={noop}
        onSubmit={noop}
        initialValues={{
          name: LONG_DECK_NAME,
          description: 'Phrasal verbs, email phrases and common job interview questions.',
          topic: 'work',
          level: 'intermediate',
          cover: 'work',
          color: 'sky',
        }}
        previewCounts={{ total: 1234, due: 34, new: 5, mastery: 0.4 }}
      />
    ),
  },
]
