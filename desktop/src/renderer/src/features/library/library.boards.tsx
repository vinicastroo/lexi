/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local helpers */
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/components/ui'
import type { Board } from '@/boards/types'
import { LEVELS, TOPICS } from '@/lib/domain'
import { libraryFixture, libraryFixturePt } from './fixtures'
import { LibraryView, type LibraryViewProps } from './LibraryView'

const SECTION = '2.5 · Library'
const noop = () => undefined

function libraryProps(overrides: Partial<LibraryViewProps> = {}): LibraryViewProps {
  return {
    status: 'ready',
    decks: libraryFixture(['work-basic', 'tech-intermediate', 'food-basic']),
    level: 'all',
    onLevelChange: noop,
    onAdd: noop,
    onOpenDeck: noop,
    ...overrides,
  }
}

function board(id: string, state: string, props: () => Partial<LibraryViewProps>): Board {
  return {
    id: `2.5-library-${id}`,
    title: `2.5 · Library · ${state}`,
    section: SECTION,
    layout: 'app',
    nav: 'library',
    render: () => <LibraryView {...libraryProps(props())} />,
  }
}

type ToastKind = 'added' | 'failed'

/** The two Library toasts, held open for the screenshot (they live in the corner of the board). */
function LibraryToast({ kind }: { kind: ToastKind }) {
  const { t } = useTranslation('library')
  const { t: tc } = useTranslation('common')
  useEffect(() => {
    const id =
      kind === 'added'
        ? toast.success(t('toast.added', { name: 'Work · Basic', count: 15 }), {
            duration: Infinity,
            action: { label: tc('buttons.studyNow'), onClick: noop },
          })
        : toast.error(tc('errors.network'), {
            duration: Infinity,
            action: { label: tc('buttons.retry'), onClick: noop },
          })
    return () => {
      toast.dismiss(id)
    }
  }, [kind, t, tc])
  return null
}

const allBasic = LEVELS.slice(0, 1).flatMap((level) => TOPICS.map((topic) => `${topic}-${level}`))

export const boards: Board[] = [
  board('default', 'default', () => ({
    decks: libraryFixture(['work-basic', 'tech-intermediate']),
  })),
  board('already-added', 'already added', () => ({
    decks: libraryFixture(['work-basic', 'work-intermediate', 'tech-intermediate', 'food-basic']),
  })),
  board('level-added', 'all of a level added', () => ({
    decks: libraryFixture(allBasic),
    level: 'basic',
  })),
  board('filtered', 'filtered by level', () => ({
    decks: libraryFixture(['work-intermediate']),
    level: 'intermediate',
  })),
  board('very-long-text', 'very long text', () => ({
    decks: libraryFixturePt(['work-basic']),
  })),
  board('first-load', 'first load', () => ({ status: 'loading', decks: undefined })),
  board('error', 'couldn’t load', () => ({ status: 'error', decks: undefined })),
  board('adding', 'adding', () => ({ addingKey: 'work-intermediate' })),
  {
    id: '2.5-library-add-failed',
    title: '2.5 · Library · couldn’t add',
    section: SECTION,
    layout: 'app',
    nav: 'library',
    render: () => (
      <>
        <LibraryView {...libraryProps()} />
        <LibraryToast kind="failed" />
      </>
    ),
  },
  {
    id: '2.5-library-added-just-now',
    title: '2.5 · Library · added just now',
    section: SECTION,
    layout: 'app',
    nav: 'library',
    render: () => (
      <>
        <LibraryView {...libraryProps({ decks: libraryFixture(['work-basic']) })} />
        <LibraryToast kind="added" />
      </>
    ),
  },
]
