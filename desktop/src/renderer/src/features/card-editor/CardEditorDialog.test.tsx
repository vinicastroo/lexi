import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui'
import { renderWithProviders } from '@/test/utils'
import { playPronunciation } from '@/lib/tts'
import type { CardOut, LookupResult } from '@/lib/api-types'
import { fail, mockApi, reply, type Handler } from './api-mock'
import { CardEditorDialog, type CardEditorDialogProps } from './CardEditorDialog'
import { lookupResult, storedCard } from './fixtures'
import { baseSettings } from '@/features/settings/fixtures'

vi.mock('@/lib/tts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/tts')>()),
  playPronunciation: vi.fn(async () => 'tts' as const),
}))

const created: CardOut = { ...storedCard, id: 99, reps: 0, state: 'new' }

function Host(props: Partial<CardEditorDialogProps>) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button onClick={() => setOpen(true)}>reopen</button>
      <CardEditorDialog
        open={open}
        onOpenChange={(next) => {
          props.onOpenChange?.(next)
          setOpen(next)
        }}
        deckId={1}
        {...props}
      />
    </>
  )
}

function setup(props: Partial<CardEditorDialogProps> = {}, routes: Record<string, Handler> = {}) {
  const api = mockApi({
    'GET /api/settings': baseSettings,
    'GET /api/cards/duplicate': { exists: false, card_id: null },
    'POST /api/cards': reply(created, 201),
    ...routes,
  })
  const user = userEvent.setup()
  const utils = renderWithProviders(<Host {...props} />)
  return { api, user, ...utils }
}

const field = (name: string) => screen.getByRole('textbox', { name: new RegExp(`^${name}`) })

beforeEach(() => {
  vi.spyOn(toast, 'success').mockReturnValue(1)
  vi.spyOn(toast, 'error').mockReturnValue(1)
})
afterEach(() => vi.restoreAllMocks())

describe('new card', () => {
  it('shows what is required under the fields and sends nothing', async () => {
    const { api, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Add the English word or phrase.')).toBeInTheDocument()
    expect(screen.getByText('Add the meaning in Portuguese.')).toBeInTheDocument()
    expect(api.to('POST /api/cards')).toHaveLength(0)
    expect(field('Front')).toHaveAttribute('aria-invalid', 'true')
  })

  it('focuses the front and saves: payload, toast, callbacks, closes', async () => {
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()
    const { api, user } = setup({ onSaved, onOpenChange })
    await waitFor(() => expect(field('Front')).toHaveFocus())
    await user.type(field('Front'), '  bring up ')
    await user.type(field('Meaning'), 'mencionar')
    await user.type(field('Phonetic'), '/brɪŋ ʌp/')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created))
    expect(api.to('POST /api/cards')[0]?.body).toEqual({
      deck_id: 1,
      front: 'bring up',
      back: 'mencionar',
      example: null,
      phonetic: '/brɪŋ ʌp/',
      notes: null,
      audio_url: null,
    })
    expect(toast.success).toHaveBeenCalledWith('Card added')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('Save and add another (Ctrl+Enter) clears the form and refocuses the front', async () => {
    const onOpenChange = vi.fn()
    const { api, user } = setup({ onOpenChange })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.type(field('Meaning'), 'mencionar')
    await user.keyboard('{Control>}{Enter}{/Control}')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Card added'))
    expect(api.to('POST /api/cards')).toHaveLength(1)
    await waitFor(() => expect(field('Front')).toHaveValue(''))
    expect(field('Meaning')).toHaveValue('')
    expect(field('Front')).toHaveFocus()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    // The cleared form is clean: closing needs no confirmation.
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('the Save and add another button does the same and shows its shortcut', async () => {
    const { api, user } = setup()
    expect(await screen.findByText('Ctrl+Enter')).toBeInTheDocument()
    await user.type(field('Front'), 'wrap up')
    await user.type(field('Meaning'), 'encerrar')
    await user.click(screen.getByRole('button', { name: /Save and add another/ }))
    await waitFor(() => expect(field('Front')).toHaveValue(''))
    expect(api.to('POST /api/cards')).toHaveLength(1)
  })

  it('keeps the values and explains when saving fails', async () => {
    const { user } = setup({}, { 'POST /api/cards': fail(503, 'offline') })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.type(field('Meaning'), 'mencionar')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const banner = await screen.findByText("Couldn't save this card")
    expect(banner.closest('[role=alert]')).toHaveTextContent(
      "You're offline. This needs the internet.",
    )
    expect(field('Front')).toHaveValue('bring up')
    expect(field('Meaning')).toHaveValue('mencionar')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('shows loading on the pressed button only, with the others disabled', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const { user } = setup(
      {},
      {
        'POST /api/cards': async () => {
          await gate
          return reply(created, 201)
        },
      },
    )
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'a')
    await user.type(field('Meaning'), 'b')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const save = await screen.findByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toHaveAttribute('aria-busy', 'true'))
    expect(screen.getByRole('button', { name: /Save and add another/ })).toBeDisabled()
    release()
  })

  it('starts empty every time it opens', async () => {
    const { user } = setup()
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'reopen' }))
    expect(await screen.findByRole('textbox', { name: /^Front/ })).toHaveValue('')
  })
})

describe('closing with unsaved changes', () => {
  it('closes at once when nothing changed', async () => {
    const onOpenChange = vi.fn()
    const { user } = setup({ onOpenChange })
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument()
  })

  it('asks first, and Keep editing stays', async () => {
    const onOpenChange = vi.fn()
    const { user } = setup({ onOpenChange })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring')
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Discard changes?')).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    await waitFor(() => expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument())
    expect(field('Front')).toHaveValue('bring')
  })

  it('Discard closes the editor', async () => {
    const onOpenChange = vi.fn()
    const { user } = setup({ onOpenChange })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('look up', () => {
  const lookup = (result: Handler) => ({ 'GET /api/lookup': result })

  it('fills only empty fields, lists meanings and fills the example when one is picked', async () => {
    const { api, user } = setup({}, lookup(lookupResult))
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.type(field('Meaning'), 'meu significado')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    expect(await screen.findByText('Meanings of “bring up”')).toBeInTheDocument()
    expect(api.to('GET /api/lookup')[0]?.query.get('word')).toBe('bring up')
    // Empty phonetic filled; the typed meaning stays.
    expect(field('Phonetic')).toHaveValue('/brɪŋ ʌp/')
    expect(field('Meaning')).toHaveValue('meu significado')
    expect(screen.getByText('verb')).toBeInTheDocument()
    expect(screen.getByText('noun')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /To raise and care for a child/ }))
    expect(field('Example sentence')).toHaveValue('They brought up three children in a small flat.')
    // Picking a definition with no example changes nothing.
    await user.click(screen.getByRole('button', { name: /To vomit/ }))
    expect(field('Example sentence')).toHaveValue('They brought up three children in a small flat.')
    await user.click(screen.getByRole('button', { name: 'Hide' }))
    expect(screen.queryByText('Meanings of “bring up”')).not.toBeInTheDocument()
  })

  it('suggests the translation into an empty meaning and keeps the audio for the card', async () => {
    const { api, user } = setup({}, lookup(lookupResult))
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    await waitFor(() => expect(field('Meaning')).toHaveValue('criar; mencionar'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.to('POST /api/cards')).toHaveLength(1))
    expect(api.to('POST /api/cards')[0]?.body).toMatchObject({
      back: 'criar; mencionar',
      phonetic: '/brɪŋ ʌp/',
      audio_url: lookupResult.audio_url,
    })
  })

  it('needs something typed first', async () => {
    setup({}, lookup(lookupResult))
    expect(await screen.findByRole('button', { name: /Look up/ })).toBeDisabled()
  })

  it('says there is no entry', async () => {
    const { user } = setup({}, lookup(fail(404, 'not_found')))
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'gonna')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    expect(
      await screen.findByText('No entry for “gonna”. Fill it in yourself.'),
    ).toBeInTheDocument()
    // The fields stay editable.
    await user.type(field('Meaning'), 'vou')
    expect(field('Meaning')).toHaveValue('vou')
  })

  it('says it is offline', async () => {
    const { user } = setup({}, lookup(fail(503, 'offline')))
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'gonna')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    expect(
      await screen.findByText("You're offline. Look up needs the internet."),
    ).toBeInTheDocument()
  })

  it('says the dictionary failed and offers Try again', async () => {
    let attempts = 0
    const { user } = setup(
      {},
      lookup(() => {
        attempts += 1
        return attempts === 1 ? fail(502, 'upstream_error') : lookupResult
      }),
    )
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    expect(await screen.findByText("Couldn't reach the dictionary. Try again.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Meanings of “bring up”')).toBeInTheDocument()
  })

  it('treats a dead engine (fetch throws) as offline', async () => {
    const { user } = setup(
      {},
      lookup(() => {
        throw new TypeError('Failed to fetch')
      }),
    )
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'gonna')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    expect(
      await screen.findByText("You're offline. Look up needs the internet."),
    ).toBeInTheDocument()
  })

  it('shows a spinner in the button while it runs, fields stay editable', async () => {
    let release: (value: LookupResult) => void = () => undefined
    const pending = new Promise<LookupResult>((resolve) => (release = resolve))
    const { user } = setup(
      {},
      lookup(() => pending),
    )
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Look up/ })).toHaveAttribute('aria-busy', 'true'),
    )
    await user.type(field('Meaning'), 'x')
    expect(field('Meaning')).toHaveValue('x')
    release(lookupResult)
  })
})

describe('duplicate warning', () => {
  it('warns after typing, without blocking the save', async () => {
    const { api, user } = setup({}, { 'GET /api/cards/duplicate': { exists: true, card_id: 5 } })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    expect(await screen.findByText('This deck already has “bring up”')).toBeInTheDocument()
    const check = api.to('GET /api/cards/duplicate').at(-1)
    expect(check?.query.get('deck_id')).toBe('1')
    expect(check?.query.get('front')).toBe('bring up')
    await user.type(field('Meaning'), 'mencionar')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.to('POST /api/cards')).toHaveLength(1))
  })

  it('does not wait for the engine on every keystroke', async () => {
    const { api, user } = setup()
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await waitFor(() => expect(api.to('GET /api/cards/duplicate').length).toBeGreaterThan(0))
    expect(api.to('GET /api/cards/duplicate').length).toBeLessThan(3)
  })
})

describe('edit card', () => {
  const routes = (extra: Record<string, Handler> = {}): Record<string, Handler> => ({
    'GET /api/cards/42': storedCard,
    ...extra,
  })

  it('fills the fields and says when the next review is', async () => {
    setup({ cardId: 42 }, routes())
    expect(await screen.findByDisplayValue(storedCard.front)).toBeInTheDocument()
    expect(field('Meaning')).toHaveValue(storedCard.back)
    expect(screen.getByText('Next review in 4 days · reviewed 6 times')).toBeInTheDocument()
    expect(screen.getByText('Edit card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save and add another/ })).not.toBeInTheDocument()
  })

  it('says new cards have not been reviewed', async () => {
    setup({ cardId: 42 }, routes({ 'GET /api/cards/42': { ...storedCard, reps: 0, state: 'new' } }))
    expect(await screen.findByText('New card · not reviewed yet')).toBeInTheDocument()
  })

  it('says a card is due now', async () => {
    setup(
      { cardId: 42 },
      routes({
        'GET /api/cards/42': { ...storedCard, due: new Date(Date.now() - 3_600_000).toISOString() },
      }),
    )
    expect(await screen.findByText('Due now · reviewed 6 times')).toBeInTheDocument()
  })

  it('saves with PATCH, toasts and closes', async () => {
    const saved = { ...storedCard, back: 'tolerar' }
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()
    const { api, user } = setup(
      { cardId: 42, onSaved, onOpenChange },
      routes({ 'PATCH /api/cards/42': saved }),
    )
    await screen.findByDisplayValue(storedCard.front)
    await user.clear(field('Meaning'))
    await user.type(field('Meaning'), 'tolerar')
    await user.keyboard('{Control>}{Enter}{/Control}')
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
    expect(api.to('PATCH /api/cards/42')[0]?.body).toMatchObject({
      front: storedCard.front,
      back: 'tolerar',
    })
    expect(toast.success).toHaveBeenCalledWith('Card saved')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("doesn't warn about the card's own front", async () => {
    const { api } = setup(
      { cardId: 42 },
      routes({ 'GET /api/cards/duplicate': { exists: true, card_id: 42 } }),
    )
    await screen.findByDisplayValue(storedCard.front)
    await waitFor(() => expect(api.to('GET /api/cards/duplicate').length).toBeGreaterThan(0))
    expect(screen.queryByText(/already has/)).not.toBeInTheDocument()
  })

  it('resets progress after a confirmation', async () => {
    let current: CardOut = storedCard
    const { api, user } = setup(
      { cardId: 42 },
      routes({
        'GET /api/cards/42': () => current,
        'POST /api/cards/42/reset': () => {
          current = { ...storedCard, reps: 0, state: 'new' }
          return current
        },
      }),
    )
    await screen.findByDisplayValue(storedCard.front)
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    const confirm = await screen.findByRole('dialog', { name: "Reset this card's progress?" })
    expect(api.to('POST /api/cards/42/reset')).toHaveLength(0)
    await user.click(within(confirm).getByRole('button', { name: 'Reset progress' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Progress reset'))
    expect(await screen.findByText('New card · not reviewed yet')).toBeInTheDocument()
  })

  it('does not reset when you cancel the confirmation', async () => {
    const { api, user } = setup({ cardId: 42 }, routes())
    await screen.findByDisplayValue(storedCard.front)
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(api.to('POST /api/cards/42/reset')).toHaveLength(0)
  })

  it('deletes with an Undo that restores the card', async () => {
    const onDeleted = vi.fn()
    const onOpenChange = vi.fn()
    const { api, user } = setup(
      { cardId: 42, onDeleted, onOpenChange },
      routes({
        'DELETE /api/cards/42': { status: 204 },
        'POST /api/cards/42/restore': storedCard,
      }),
    )
    await screen.findByDisplayValue(storedCard.front)
    await user.click(screen.getByRole('button', { name: 'Delete card' }))
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(42))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    const options = vi.mocked(toast.success).mock.calls.at(-1)?.[1]
    expect(vi.mocked(toast.success).mock.calls.at(-1)?.[0]).toBe('Card deleted')
    options?.action?.onClick()
    await waitFor(() => expect(api.to('POST /api/cards/42/restore')).toHaveLength(1))
  })

  it('tells you when the delete failed and stays open', async () => {
    const onDeleted = vi.fn()
    const { user } = setup(
      { cardId: 42, onDeleted },
      routes({ 'DELETE /api/cards/42': fail(500, 'unknown') }),
    )
    await screen.findByDisplayValue(storedCard.front)
    await user.click(screen.getByRole('button', { name: 'Delete card' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't delete this card. Try again."),
    )
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it("shows a skeleton while loading and an error with Try again if it can't load", async () => {
    let attempts = 0
    const { user } = setup(
      { cardId: 42 },
      routes({
        'GET /api/cards/42': () => {
          attempts += 1
          return attempts <= 1 ? fail(500, 'unknown') : storedCard
        },
      }),
    )
    expect(await screen.findByText("Couldn't load this card")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByDisplayValue(storedCard.front)).toBeInTheDocument()
  })
})

describe('listen', () => {
  it('plays the recorded audio, falling back to the voice from Settings', async () => {
    const { user } = setup({}, { 'GET /api/lookup': lookupResult })
    await user.type(await screen.findByRole('textbox', { name: /^Front/ }), 'bring up')
    await user.click(screen.getByRole('button', { name: /Look up/ }))
    await screen.findByText('Meanings of “bring up”')
    await user.click(screen.getByRole('button', { name: 'Listen' }))
    expect(playPronunciation).toHaveBeenCalledWith({
      audioUrl: lookupResult.audio_url,
      text: 'bring up',
      voiceURI: baseSettings.tts_voice,
      rate: baseSettings.tts_rate,
    })
  })

  it('is disabled without a front', async () => {
    setup()
    expect(await screen.findByRole('button', { name: 'Listen' })).toBeDisabled()
  })
})
