import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui'
import { fail, mockApi, reply, type Handler } from '@/features/card-editor/api-mock'
import { baseSettings, noKeySettings } from '@/features/settings/fixtures'
import type { DeckOut, GenerateOut } from '@/lib/api-types'
import { renderWithProviders } from '@/test/utils'
import { GenerateDialog, type GenerateDialogProps } from './GenerateDialog'
import { thirtyCards, twelveCards, twentyCards } from './fixtures'

const deck = (id: number, name: string, level: DeckOut['level']): DeckOut =>
  ({ id, name, level }) as DeckOut

const DECKS = [
  deck(1, 'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager', 'basic'),
  deck(2, 'Custom deck without level', null),
  deck(3, 'Job interview English', 'advanced'),
]

const generated = (cards = twentyCards, requested = 20): GenerateOut => ({
  cards,
  requested,
  model: 'claude-haiku-5-5',
})

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>
}

function Host(props: Partial<GenerateDialogProps>) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Where />
      <button onClick={() => setOpen(true)}>reopen</button>
      <GenerateDialog
        open={open}
        deckId={1}
        {...props}
        onOpenChange={(next) => {
          props.onOpenChange?.(next)
          setOpen(next)
        }}
      />
    </>
  )
}

function setup(props: Partial<GenerateDialogProps> = {}, routes: Record<string, Handler> = {}) {
  const api = mockApi({
    'GET /api/settings': baseSettings,
    'GET /api/decks': DECKS,
    'POST /api/ai/generate': generated(),
    ...routes,
  })
  const user = userEvent.setup()
  return { api, user, ...renderWithProviders(<Host {...props} />) }
}

const text = () => screen.findByRole('textbox', { name: /What should the cards be about/ })
const generateButton = () => screen.getByRole('button', { name: /^Generate/ })

async function fillAndGenerate(user: ReturnType<typeof userEvent.setup>, input = 'job interviews') {
  await user.type(await text(), input)
  await user.click(generateButton())
}

beforeEach(() => {
  vi.spyOn(toast, 'success').mockReturnValue(1)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the form', () => {
  it('starts with the deck it was opened for, the deck level and 15 cards', async () => {
    setup()
    await text()
    expect(generateButton()).toBeDisabled()
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('1'))
    expect(screen.getByRole('textbox', { name: /Number of cards/ })).toHaveValue('15')
    expect(screen.getByRole('radio', { name: 'Basic' })).toBeChecked()
  })

  it("falls back to the level in Settings when the deck has none, and the user's pick wins", async () => {
    const { user } = setup({ deckId: 2 })
    await text()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Intermediate' })).toBeChecked())
    await user.click(screen.getByRole('radio', { name: 'Advanced' }))
    await user.selectOptions(screen.getByRole('combobox'), '1')
    expect(screen.getByRole('radio', { name: 'Advanced' })).toBeChecked()
  })

  it('follows the level of the deck picked until you choose one yourself', async () => {
    const { user } = setup()
    await text()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Basic' })).toBeChecked())
    await user.selectOptions(screen.getByRole('combobox'), '3')
    expect(screen.getByRole('radio', { name: 'Advanced' })).toBeChecked()
  })

  it('uses the first deck when none was given', async () => {
    setup({ deckId: undefined })
    await text()
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('1'))
  })

  it('counts characters and blocks Generate over 10,000 with the reason', async () => {
    const { api, user } = setup()
    const box = await text()
    fireEvent.change(box, { target: { value: 'a'.repeat(10_342) } })
    expect(screen.getByText('10342 / 10000')).toBeInTheDocument()
    expect(
      screen.getByText("That's 342 characters too many. The limit is 10,000."),
    ).toBeInTheDocument()
    expect(generateButton()).toBeDisabled()
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(api.to('POST /api/ai/generate')).toHaveLength(0)
    fireEvent.change(box, { target: { value: 'a'.repeat(10_000) } })
    expect(generateButton()).toBeEnabled()
  })

  it('blocks a number of cards outside 5 to 30', async () => {
    const { user } = setup()
    await user.type(await text(), 'topic')
    const count = screen.getByRole('textbox', { name: /Number of cards/ })
    await user.clear(count)
    await user.type(count, '31')
    expect(screen.getByText('Pick a number from 5 to 30.')).toBeInTheDocument()
    expect(generateButton()).toBeDisabled()
    await user.clear(count)
    await user.type(count, '30')
    expect(generateButton()).toBeEnabled()
  })

  it('says so when there are no decks', async () => {
    setup({ deckId: undefined }, { 'GET /api/decks': [] })
    expect(
      await screen.findByText("You don't have any deck yet. Create one first."),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeDisabled()
    expect(generateButton()).toBeDisabled()
  })

  it("says when the decks can't load", async () => {
    setup({ deckId: undefined }, { 'GET /api/decks': fail(500, 'unknown') })
    expect(await screen.findByText("Couldn't load your decks.")).toBeInTheDocument()
  })
})

describe('no API key', () => {
  it('shows the piece and sends you to Settings', async () => {
    const onOpenChange = vi.fn()
    const { user } = setup({ onOpenChange }, { 'GET /api/settings': noKeySettings })
    expect(await screen.findByText('Add your Claude API key to generate cards')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open Settings' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(screen.getByTestId('where')).toHaveTextContent('/settings')
  })
})

describe('generating', () => {
  it('sends the form, shows the progress and then the preview', async () => {
    let release: (value: GenerateOut) => void = () => undefined
    const pending = new Promise<GenerateOut>((resolve) => (release = resolve))
    const { api, user } = setup({}, { 'POST /api/ai/generate': () => pending })
    await user.type(await text(), '  job interviews ')
    const count = screen.getByRole('textbox', { name: /Number of cards/ })
    await user.clear(count)
    await user.type(count, '20')
    await user.click(generateButton())
    expect(await screen.findByText('Writing 20 cards…')).toBeInTheDocument()
    expect(screen.queryByText(/Still writing/)).not.toBeInTheDocument()
    expect(api.to('POST /api/ai/generate')[0]?.body).toEqual({
      text: 'job interviews',
      deck_id: 1,
      count: 20,
      level: 'basic',
    })
    release(generated())
    expect(await screen.findByText('20 cards ready')).toBeInTheDocument()
  })

  it('admits it is slow after 8 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const pending = new Promise<GenerateOut>(() => undefined)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    setup({}, { 'POST /api/ai/generate': () => pending })
    await fillAndGenerate(user)
    expect(await screen.findByText('Writing 15 cards…')).toBeInTheDocument()
    expect(screen.queryByText(/Still writing/)).not.toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_100)
    })
    expect(screen.getByText('Still writing… long texts take up to 30 seconds')).toBeInTheDocument()
  })

  it('Cancel aborts the request and brings the form back with the text', async () => {
    let seen: AbortSignal | undefined
    const { user } = setup(
      {},
      {
        'POST /api/ai/generate': ({ signal }) => {
          seen = signal
          return new Promise(() => undefined)
        },
      },
    )
    await fillAndGenerate(user, 'job interviews')
    await screen.findByText('Writing 15 cards…')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(seen?.aborted).toBe(true)
    expect(await text()).toHaveValue('job interviews')
    expect(screen.queryByText('Writing 15 cards…')).not.toBeInTheDocument()
  })

  it('ignores an answer that arrives after Cancel', async () => {
    let release: (value: GenerateOut) => void = () => undefined
    const pending = new Promise<GenerateOut>((resolve) => (release = resolve))
    const { user } = setup({}, { 'POST /api/ai/generate': () => pending })
    await fillAndGenerate(user)
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    release(generated())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText('20 cards ready')).not.toBeInTheDocument()
    expect(await text()).toBeInTheDocument()
  })

  it('aborts when the dialog is closed with Esc', async () => {
    let seen: AbortSignal | undefined
    const onOpenChange = vi.fn()
    const { user } = setup(
      { onOpenChange },
      {
        'POST /api/ai/generate': ({ signal }) => {
          seen = signal
          return new Promise(() => undefined)
        },
      },
    )
    await fillAndGenerate(user)
    await screen.findByText('Writing 15 cards…')
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(seen?.aborted).toBe(true)
  })

  it('Ctrl+Enter generates', async () => {
    const { api, user } = setup()
    await user.type(await text(), 'job interviews')
    await user.keyboard('{Control>}{Enter}{/Control}')
    await screen.findByText('20 cards ready')
    expect(api.to('POST /api/ai/generate')).toHaveLength(1)
  })
})

describe('errors', () => {
  it.each([
    ['invalid_api_key', 401, 'Claude rejected the API key. Check it in Settings.', true],
    ['busy', 503, 'Claude is busy right now. Try again in a minute.', false],
    ['offline', 503, "You're offline. Generating needs the internet.", false],
    ['bad_output', 502, "Couldn't read Claude's answer. Try again.", false],
    ['billing', 402, 'Your Claude account has a billing problem. Check it at Anthropic.', false],
    ['no_api_key', 400, 'Add your Claude API key in Settings to generate cards.', true],
  ])('%s', async (code, status, message, hasSettingsAction) => {
    const { user } = setup({}, { 'POST /api/ai/generate': fail(status, code) })
    await fillAndGenerate(user)
    const banner = (await screen.findByText(message)).closest('[role]')
    expect(banner).toBeInTheDocument()
    // The form is back with everything the user typed.
    expect(await text()).toHaveValue('job interviews')
    expect(!!within(banner as HTMLElement).queryByRole('button', { name: 'Open Settings' })).toBe(
      hasSettingsAction,
    )
    // And they can try again.
    expect(generateButton()).toBeEnabled()
  })

  it('anything else gets the generic message', async () => {
    const { user } = setup({}, { 'POST /api/ai/generate': fail(500, 'weird') })
    await fillAndGenerate(user)
    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
  })

  it('Open Settings in an error leaves the dialog for the settings page', async () => {
    const { user } = setup({}, { 'POST /api/ai/generate': fail(401, 'invalid_api_key') })
    await fillAndGenerate(user)
    await user.click(await screen.findByRole('button', { name: 'Open Settings' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/settings')
  })

  it('a new attempt clears the old error', async () => {
    let attempts = 0
    const { user } = setup(
      {},
      {
        'POST /api/ai/generate': () => (++attempts === 1 ? fail(503, 'busy') : generated()),
      },
    )
    await fillAndGenerate(user)
    await screen.findByText('Claude is busy right now. Try again in a minute.')
    await user.click(generateButton())
    expect(await screen.findByText('20 cards ready')).toBeInTheDocument()
    expect(screen.queryByText(/Claude is busy/)).not.toBeInTheDocument()
  })
})

describe('result preview', () => {
  it('ticks the new cards, tags and unticks the duplicates, names the deck on the button', async () => {
    const { user } = setup()
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    const list = screen.getByRole('list', { name: 'Generated cards' })
    const boxes = within(list).getAllByRole('checkbox')
    expect(boxes).toHaveLength(20)
    expect(boxes.filter((box) => (box as HTMLInputElement).checked)).toHaveLength(18)
    expect(within(list).getAllByText('Already in deck')).toHaveLength(2)
    expect(within(list).getByRole('checkbox', { name: /^follow up/ })).not.toBeChecked()
    expect(screen.getByText('18 selected')).toBeInTheDocument()
    // A long deck name is cut so the button keeps one line.
    expect(
      screen.getByRole('button', { name: 'Add 18 cards to Phrasal verbs for remote me…' }),
    ).toBeInTheDocument()
  })

  it('says how many it got when fewer than asked', async () => {
    const { user } = setup({}, { 'POST /api/ai/generate': generated(twelveCards, 20) })
    await fillAndGenerate(user)
    expect(await screen.findByText('Got 12 of 20 cards')).toBeInTheDocument()
  })

  it('toggles cards, selects all and clears', async () => {
    const { user } = setup({}, { 'GET /api/decks': [deck(1, 'Short', 'basic')] })
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    await user.click(screen.getByRole('checkbox', { name: /^bring up/ }))
    expect(screen.getByText('17 selected')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add 17 cards to Short' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    expect(screen.getByText('20 selected')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.getByText('0 selected')).toBeInTheDocument()
    const none = screen.getByRole('button', { name: 'Pick at least one card' })
    expect(none).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /^wrap up/ }))
    expect(screen.getByRole('button', { name: 'Add 1 card to Short' })).toBeEnabled()
  })

  it('adds the picked cards in one request, toasts, closes and tells the caller', async () => {
    const onAdded = vi.fn()
    const onOpenChange = vi.fn()
    const { api, user } = setup(
      { onAdded, onOpenChange },
      {
        'GET /api/decks': [deck(1, 'Short', 'basic')],
        'POST /api/cards/bulk': reply([], 201),
      },
    )
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    await user.click(screen.getByRole('button', { name: 'Add 18 cards to Short' }))
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith({ deckId: 1, count: 18 }))
    const body = api.to('POST /api/cards/bulk')[0]?.body as {
      deck_id: number
      cards: Record<string, unknown>[]
    }
    expect(body.deck_id).toBe(1)
    expect(body.cards).toHaveLength(18)
    expect(body.cards[0]).toEqual({
      front: 'bring up',
      back: 'mencionar; levantar um assunto',
      example: 'Can I bring up the budget before we wrap up?',
      phonetic: '/brɪŋ ʌp/',
      notes: null,
    })
    expect(body.cards.some((card) => 'duplicate' in card)).toBe(false)
    expect(toast.success).toHaveBeenCalledWith('18 cards added to Short')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('keeps the selection and says so when adding fails', async () => {
    const onAdded = vi.fn()
    const { user } = setup(
      { onAdded },
      {
        'GET /api/decks': [deck(1, 'Short', 'basic')],
        'POST /api/cards/bulk': fail(500, 'unknown'),
      },
    )
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    await user.click(screen.getByRole('checkbox', { name: /^bring up/ }))
    await user.click(screen.getByRole('button', { name: 'Add 17 cards to Short' }))
    expect(
      await screen.findByText("Couldn't add the cards. Your selection is still here."),
    ).toBeInTheDocument()
    expect(screen.getByText('17 selected')).toBeInTheDocument()
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('Back returns to the form with what was typed', async () => {
    const { user } = setup()
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await text()).toHaveValue('job interviews')
  })

  it('handles 30 cards with several duplicates', async () => {
    const { user } = setup({}, { 'POST /api/ai/generate': generated(thirtyCards, 30) })
    await fillAndGenerate(user)
    await screen.findByText('30 cards ready')
    const duplicates = thirtyCards.filter((card) => card.duplicate).length
    expect(screen.getByText(`${30 - duplicates} selected`)).toBeInTheDocument()
  })

  it('starts clean every time it opens', async () => {
    const { user } = setup()
    await fillAndGenerate(user)
    await screen.findByText('20 cards ready')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'reopen' }))
    expect(await text()).toHaveValue('')
  })
})
