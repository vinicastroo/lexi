/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import type { Board } from '@/boards/types'
import { useTranslation } from 'react-i18next'
import { GenerateView, type GenerateViewProps } from './GenerateView'
import { boardDecks, hugeText, pastedText, thirtyCards, twelveCards, twentyCards } from './fixtures'
import { defaultSelection } from './generate'

const noop = () => undefined

function Base(props: Partial<GenerateViewProps>) {
  const { t } = useTranslation('ai')
  const error = props.error
  return (
    <GenerateView
      frame="panel"
      phase="form"
      values={{ text: pastedText, deckId: 1, count: '20', level: 'intermediate' }}
      onChange={noop}
      decks={{ status: 'ready', items: boardDecks }}
      onGenerate={noop}
      onClose={noop}
      onOpenSettings={noop}
      onStop={noop}
      errorText={error && error !== 'unknown' ? t(`errors.${error}`) : undefined}
      {...props}
    />
  )
}

const section = '2.4 · Generate with AI'

function board(slug: string, state: string, render: () => React.ReactNode): Board {
  return {
    id: `2.4-generate-${slug}`,
    title: `2.4 · Generate with AI · ${state}`,
    section,
    layout: 'dialog',
    render,
  }
}

const emptyValues = { text: '', deckId: 1, count: '15', level: 'intermediate' as const }

export const boards: Board[] = [
  board('default', 'default', () => <Base values={emptyValues} />),
  board('text-filled', 'text pasted', () => <Base />),
  board('no-api-key', 'no API key', () => <Base values={emptyValues} noApiKey />),
  board('very-long-input', 'very long input', () => (
    <Base values={{ ...emptyValues, text: hugeText }} />
  )),
  board('generating', 'generating', () => <Base phase="generating" />),
  board('slow', 'slow', () => <Base phase="generating" slow />),
  board('result-preview', 'result preview', () => (
    <Base
      phase="result"
      result={{ cards: twentyCards, requested: 20 }}
      selected={defaultSelection(twentyCards)}
    />
  )),
  board('fewer-than-asked', 'fewer than asked', () => (
    <Base
      phase="result"
      result={{ cards: twelveCards, requested: 20 }}
      selected={defaultSelection(twelveCards)}
    />
  )),
  board('duplicates', 'duplicates', () => (
    <Base
      phase="result"
      values={{ ...emptyValues, deckId: 2 }}
      result={{ cards: thirtyCards, requested: 30 }}
      selected={defaultSelection(thirtyCards)}
    />
  )),
  board('add-failed', "couldn't add", () => (
    <Base
      phase="result"
      result={{ cards: twelveCards, requested: 12 }}
      selected={defaultSelection(twelveCards)}
      addFailed
    />
  )),
  board('key-rejected', 'key rejected', () => <Base error="invalid_api_key" />),
  board('busy', 'busy or rate limited', () => <Base error="busy" />),
  board('offline', 'offline', () => <Base error="offline" />),
  board('unreadable', 'unreadable answer', () => <Base error="bad_output" />),
  board('billing', 'billing problem', () => <Base error="billing" />),
]
