import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppearanceSync } from '@/app/appearance'
import { toast } from '@/components/ui'
import { fail, mockApi, type Handler, type RecordedCall } from '@/features/card-editor/api-mock'
import { i18next } from '@/i18n'
import type { SettingsOut, SettingsPatch } from '@/lib/api-types'
import { renderWithProviders } from '@/test/utils'
import { baseSettings, noKeySettings } from './fixtures'
import { SettingsPage } from './SettingsPage'

/** A tiny stateful engine for GET and PATCH /api/settings. */
function engine(initial: SettingsOut, onPatch?: (call: RecordedCall) => Handler | void) {
  let state = initial
  const routes: Record<string, Handler> = {
    'GET /api/settings': () => state,
    'PATCH /api/settings': (call) => {
      const early = onPatch?.(call)
      if (early !== undefined) return early as never
      const { ai_api_key, ai_model, ...rest } = call.body as SettingsPatch
      const ai = { ...state.ai }
      if (ai_model) ai.model = ai_model
      if (ai_api_key !== undefined) {
        ai.has_api_key = !!ai_api_key
        ai.api_key_hint = ai_api_key ? `…${ai_api_key.slice(-4)}` : null
      }
      state = { ...state, ...rest, ai } as SettingsOut
      return state
    },
    'GET /api/decks': [
      { id: 1, name: 'Phrasal verbs' },
      { id: 2, name: 'Job interview English' },
    ],
  }
  return {
    routes,
    get state() {
      return state
    },
  }
}

function stubVoices(voices: { voiceURI: string; name: string; lang: string }[]) {
  const synth = {
    getVoices: vi.fn(() => voices),
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      lang = ''
      rate = 1
      voice: unknown
      onend: unknown
      onerror: unknown
      constructor(text: string) {
        this.text = text
      }
    },
  )
  return synth
}

const US = { voiceURI: 'us', name: 'Aria', lang: 'en-US' }
const UK = { voiceURI: 'uk', name: 'Sonia', lang: 'en-GB' }

function setup(
  initial = baseSettings,
  extra: Record<string, Handler> = {},
  onPatch?: Parameters<typeof engine>[1],
) {
  const server = engine(initial, onPatch)
  const api = mockApi({ ...server.routes, ...extra })
  const user = userEvent.setup()
  const utils = renderWithProviders(
    <>
      <AppearanceSync />
      <SettingsPage />
    </>,
  )
  return { api, user, server, ...utils }
}

beforeEach(() => {
  stubVoices([US, UK])
  vi.spyOn(toast, 'success').mockReturnValue(1)
  vi.spyOn(toast, 'error').mockReturnValue(1)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  delete (window as { lexi?: unknown }).lexi
})

const sectionOf = (name: string) => screen.getByRole('region', { name })

describe('loading', () => {
  it('shows a skeleton, then the settings', async () => {
    setup()
    expect(document.querySelector('[aria-busy]')).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: /Intermediate/ })).toBeChecked()
    expect(screen.getByLabelText('Daily goal')).toHaveValue('30')
    expect(screen.getByLabelText('New cards per day')).toHaveValue('15')
  })

  it("explains when it can't load and retries", async () => {
    let attempts = 0
    const { user } = setup(baseSettings, {
      'GET /api/settings': () => (++attempts === 1 ? fail(500, 'unknown') : baseSettings),
    })
    expect(await screen.findByText("Couldn't load your settings")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Daily goal')).toBeInTheDocument()
  })
})

describe('auto save', () => {
  it('saves a segmented choice at once and shows Saved beside it', async () => {
    const { api, user } = setup()
    await user.click(await screen.findByRole('radio', { name: /Basic/ }))
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1))
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ level: 'basic' })
    expect(await within(sectionOf('Study')).findByText('Saved')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Basic/ })).toBeChecked()
  })

  it('the Saved check goes away by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockApi(engine(baseSettings).routes)
    renderWithProviders(<SettingsPage />)
    await user.click(await screen.findByRole('radio', { name: /Basic/ }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('shows the error at the field and puts the old value back when saving fails', async () => {
    const { user } = setup(baseSettings, {}, () => fail(500, 'unknown') as never)
    await user.click(await screen.findByRole('radio', { name: /Advanced/ }))
    expect(
      await within(sectionOf('Study')).findByText(
        "Couldn't save this. Your previous value is back.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Intermediate/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Advanced/ })).not.toBeChecked()
  })

  it('a saved settings object stays complete in the shared query', async () => {
    const { client, user } = setup()
    await user.click(await screen.findByRole('radio', { name: /Basic/ }))
    await screen.findByText('Saved')
    const cached = client.getQueryData<SettingsOut>(['settings'])
    expect(cached).toMatchObject({
      level: 'basic',
      daily_goal: 30,
      ai: { model: 'claude-haiku-5-5' },
    })
  })

  it('refreshes the study queue and stats when the limits change', async () => {
    const { client, user } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    fireEvent.change(await screen.findByLabelText('Desired retention'), { target: { value: '93' } })
    await screen.findByText('Saved', undefined, { timeout: 3000 })
    expect(spy).toHaveBeenCalledWith({ queryKey: ['study'] })
    spy.mockClear()
    await user.clear(screen.getByLabelText('Daily goal'))
    await user.type(screen.getByLabelText('Daily goal'), '40')
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['stats'] }), {
      timeout: 3000,
    })
  })
})

describe('numbers', () => {
  it('waits for the typing to settle and sends one request', async () => {
    const { api, user } = setup()
    const goal = await screen.findByLabelText('Daily goal')
    await user.clear(goal)
    await user.type(goal, '42')
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1), { timeout: 3000 })
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ daily_goal: 42 })
    expect(goal).toHaveValue('42')
  })

  it('flags a number out of range and does not save it', async () => {
    const { api, user } = setup()
    const goal = await screen.findByLabelText('Daily goal')
    await user.clear(goal)
    await user.type(goal, '900')
    expect(screen.getByText('Use a number from 1 to 500.')).toBeInTheDocument()
    expect(goal).toHaveAttribute('aria-invalid', 'true')
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(api.to('PATCH /api/settings')).toHaveLength(0)
    const fresh = screen.getByLabelText('New cards per day')
    await user.clear(fresh)
    await user.type(fresh, '0')
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1), { timeout: 3000 })
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ new_cards_per_day: 0 })
  })

  it('does not save a number that is already saved', async () => {
    const { api, user } = setup()
    const goal = await screen.findByLabelText('Daily goal')
    await user.clear(goal)
    await user.type(goal, '30')
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(api.to('PATCH /api/settings')).toHaveLength(0)
  })

  it('goes back to the saved number when the save fails', async () => {
    const { user } = setup(baseSettings, {}, () => fail(500, 'unknown') as never)
    const goal = await screen.findByLabelText('Daily goal')
    await user.clear(goal)
    await user.type(goal, '60')
    expect(
      await screen.findByText("Couldn't save this. Your previous value is back.", undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument()
    expect(goal).toHaveValue('30')
  })

  it('retention slider: explains the trade-off live and saves the percent as a ratio', async () => {
    const { api } = setup()
    const slider = await screen.findByLabelText('Desired retention')
    expect(
      screen.getByText(/At 90%, you should remember about 9 of every 10 cards/),
    ).toBeInTheDocument()
    fireEvent.change(slider, { target: { value: '95' } })
    expect(screen.getByText(/At 95%, you should remember about 10 of every 10/)).toBeInTheDocument()
    expect(slider).toHaveAttribute('aria-valuetext', '95%')
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1), { timeout: 3000 })
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ desired_retention: 0.95 })
  })
})

describe('appearance', () => {
  it('applies the theme at once, before the engine answers', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const { user, server } = setup(baseSettings, {}, () => {
      return (async () => {
        await gate
        return { ...server.state, theme: 'dark' }
      })() as never
    })
    await user.click(await screen.findByRole('radio', { name: 'Dark' }))
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'))
    release()
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'))
  })

  it('puts the theme back when saving fails', async () => {
    const { user } = setup(baseSettings, {}, () => fail(500, 'unknown') as never)
    await user.click(await screen.findByRole('radio', { name: 'Light' }))
    await within(sectionOf('Appearance')).findByText(
      "Couldn't save this. Your previous value is back.",
    )
    expect(document.documentElement.getAttribute('data-theme')).toBeNull()
    expect(screen.getByRole('radio', { name: 'System', checked: true })).toBeInTheDocument()
  })

  it('switches the language and the screen follows', async () => {
    const { api, user } = setup()
    await user.click(await screen.findByRole('radio', { name: 'Português' }))
    expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
    expect(i18next.language).toBe('pt-BR')
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ language: 'pt-BR' })
    // The labels are the same across languages.
    expect(screen.getByRole('radio', { name: 'English' })).toBeInTheDocument()
  })
})

describe('voice', () => {
  it('lists the English voices and saves the choice, or none for automatic', async () => {
    const { api, user } = setup()
    const select = await screen.findByLabelText('English voice')
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Automatic', 'Aria (en-US)', 'Sonia (en-GB)'])
    await user.selectOptions(select, 'uk')
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1))
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ tts_voice: 'uk' })
    await user.selectOptions(select, 'Automatic')
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(2))
    expect(api.to('PATCH /api/settings')[1]?.body).toEqual({ tts_voice: null })
  })

  it('saves the speed and plays a sample with the chosen voice', async () => {
    const synth = stubVoices([US, UK])
    const { api, user } = setup({ ...baseSettings, tts_voice: 'uk' })
    fireEvent.change(await screen.findByLabelText('Speed'), { target: { value: '1.3' } })
    expect(screen.getByText('1.3×')).toBeInTheDocument()
    await waitFor(() => expect(api.to('PATCH /api/settings')).toHaveLength(1), { timeout: 3000 })
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ tts_rate: 1.3 })
    await user.click(screen.getByRole('button', { name: 'Test voice' }))
    expect(synth.speak).toHaveBeenCalled()
    const utterance = synth.speak.mock.calls.at(-1)?.[0] as { text: string; rate: number }
    expect(utterance.text).toBe('Hello! This is how I sound.')
  })

  it('without an English voice: disabled, with how to install one in Windows', async () => {
    stubVoices([])
    setup()
    const select = await screen.findByLabelText('English voice')
    expect(select).toBeDisabled()
    expect(screen.getByText('No English voice found')).toBeInTheDocument()
    expect(screen.getByText(/open Settings, then Time & language, then Speech/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Test voice' })).toBeDisabled()
    expect(screen.getByLabelText('Speed')).toBeDisabled()
  })
})

describe('Claude API key', () => {
  it('empty: Save and Test are off until it makes sense, nothing to remove', async () => {
    setup(noKeySettings)
    const input = await screen.findByLabelText('Claude API key')
    expect(input).toHaveAttribute('type', 'password')
    expect(input).toHaveAttribute('placeholder', 'sk-ant-…')
    expect(screen.getByRole('button', { name: 'Save key' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Test key' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove key' })).not.toBeInTheDocument()
  })

  it('saves a pasted key, clears the field and shows the hint', async () => {
    const { api, user } = setup(noKeySettings)
    const input = await screen.findByLabelText('Claude API key')
    await user.type(input, '  sk-ant-secret-9f2k ')
    expect(screen.getByRole('button', { name: 'Test key' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Save key' }))
    await waitFor(() => expect(input).toHaveAttribute('placeholder', '••••9f2k'))
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ ai_api_key: 'sk-ant-secret-9f2k' })
    expect(input).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Remove key' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Test key' })).toBeEnabled()
  })

  it('shows the hint of a key that is set, and removes it', async () => {
    const { api, user } = setup()
    const input = await screen.findByLabelText('Claude API key')
    expect(input).toHaveAttribute('placeholder', '••••1234')
    await user.click(screen.getByRole('button', { name: 'Remove key' }))
    await waitFor(() => expect(input).toHaveAttribute('placeholder', 'sk-ant-…'))
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ ai_api_key: null })
  })

  it('keeps the draft when saving the key fails', async () => {
    const { user } = setup(noKeySettings, {}, () => fail(500, 'unknown') as never)
    const input = await screen.findByLabelText('Claude API key')
    await user.type(input, 'sk-ant-abc')
    await user.click(screen.getByRole('button', { name: 'Save key' }))
    expect(
      await screen.findByText("Couldn't save this. Your previous value is back."),
    ).toBeInTheDocument()
    expect(input).toHaveValue('sk-ant-abc')
  })

  it('testing shows progress, then "works"', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const { user } = setup(baseSettings, {
      'POST /api/settings/ai/test': async () => {
        await gate
        return { ok: true, code: 'ok', message: 'ok' }
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Test key' }))
    expect(await screen.findByText('Testing the key…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Test key' })).toHaveAttribute('aria-busy', 'true')
    release()
    expect(await screen.findByText('The key works.')).toBeInTheDocument()
  })

  it.each([
    [
      { ok: false, code: 'invalid_api_key', message: 'x' },
      'Claude rejected this key. Check it and save it again.',
    ],
    [
      { ok: false, code: 'offline', message: 'x' },
      "You're offline, so the key can't be tested now.",
    ],
    [{ ok: false, code: 'billing', message: 'x' }, "Couldn't test the key. Try again."],
    [{ ok: false, code: 'no_api_key', message: 'x' }, 'Save a key first.'],
  ])('result %j', async (result, text) => {
    const { user } = setup(baseSettings, { 'POST /api/settings/ai/test': result })
    await user.click(await screen.findByRole('button', { name: 'Test key' }))
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it("can't reach the engine: says the test failed", async () => {
    const { user } = setup(baseSettings, {
      'POST /api/settings/ai/test': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Test key' }))
    expect(await screen.findByText("Couldn't test the key. Try again.")).toBeInTheDocument()
  })

  it('picks the model: Haiku by default, Sonnet as an option', async () => {
    const { api, user } = setup()
    const select = await screen.findByLabelText('Model')
    expect(select).toHaveValue('claude-haiku-5-5')
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.getAttribute('value')),
    ).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5'])
    await user.selectOptions(select, 'claude-sonnet-5-5')
    await waitFor(() => expect(select).toHaveValue('claude-sonnet-5-5'))
    expect(api.to('PATCH /api/settings')[0]?.body).toEqual({ ai_model: 'claude-sonnet-5-5' })
  })

  it('keeps an unknown saved model selectable', async () => {
    setup({ ...baseSettings, ai: { ...baseSettings.ai, model: 'claude-future-9' } })
    expect(await screen.findByLabelText('Model')).toHaveValue('claude-future-9')
  })
})

describe('data', () => {
  it('imports a CSV into the chosen deck and reports it', async () => {
    const { api, user } = setup(baseSettings, {
      'POST /api/decks/2/import': {
        imported: 118,
        skipped: 2,
        errors: [{ line: 14, message: 'Already in this deck: bring up', reason: 'duplicate' }],
      },
    })
    await user.selectOptions(await screen.findByLabelText('Into deck'), '2')
    const file = new File(['front,back\nbring up,mencionar'], 'cards.csv', { type: 'text/csv' })
    await user.upload(screen.getByLabelText('Choose CSV file', { selector: 'input' }), file)
    expect(await screen.findByText('Imported 118 · skipped 2')).toBeInTheDocument()
    expect(screen.getByText('Line 14: Already in this deck: bring up')).toBeInTheDocument()
    const sent = (api.to('POST /api/decks/2/import')[0]?.body as FormData).get('file') as File
    expect(await sent.text()).toContain('bring up')
  })

  it('says why an import failed', async () => {
    const { user } = setup(baseSettings, { 'POST /api/decks/1/import': fail(422, 'invalid_csv') })
    await screen.findByLabelText('Into deck')
    await user.upload(
      screen.getByLabelText('Choose CSV file', { selector: 'input' }),
      new File(['x'], 'bad.csv', { type: 'text/csv' }),
    )
    expect(
      await screen.findByText("Couldn't read that CSV file. Check the columns and try again."),
    ).toBeInTheDocument()
  })

  it('needs a deck first', async () => {
    setup(baseSettings, { 'GET /api/decks': [] })
    expect(await screen.findByText('Create a deck first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose CSV file' })).toBeDisabled()
  })

  it('exports everything as a download, through the API client', async () => {
    const created = vi.fn(() => 'blob:backup')
    const revoked = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const { api, user } = setup(baseSettings, { 'GET /api/export': { version: 1, decks: [] } })
    await user.click(await screen.findByRole('button', { name: 'Export backup' }))
    expect(await screen.findByText('Backup saved')).toBeInTheDocument()
    expect(api.to('GET /api/export')).toHaveLength(1)
    expect(created).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
  })

  it('says when the export failed', async () => {
    const { user } = setup(baseSettings, { 'GET /api/export': fail(500, 'unknown') })
    await user.click(await screen.findByRole('button', { name: 'Export backup' }))
    expect(await screen.findByText("Couldn't export. Try again.")).toBeInTheDocument()
  })

  it('resets all progress only after a danger confirmation', async () => {
    const { api, user } = setup(baseSettings, {
      'POST /api/settings/reset-progress': { status: 204 },
    })
    await user.click(await screen.findByRole('button', { name: 'Reset all progress' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset all progress?' })
    expect(api.to('POST /api/settings/reset-progress')).toHaveLength(0)
    // Cancel is the focused, safe choice.
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Reset everything' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('All progress reset'))
    expect(api.to('POST /api/settings/reset-progress')).toHaveLength(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('cancelling the confirmation resets nothing', async () => {
    const { api, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Reset all progress' }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(api.to('POST /api/settings/reset-progress')).toHaveLength(0)
  })

  it('tells you when the reset failed', async () => {
    const { user } = setup(baseSettings, {
      'POST /api/settings/reset-progress': fail(500, 'unknown'),
    })
    await user.click(await screen.findByRole('button', { name: 'Reset all progress' }))
    await user.click(await screen.findByRole('button', { name: 'Reset everything' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't reset. Nothing changed."),
    )
  })
})

describe('about', () => {
  it('shows the version and the two links', async () => {
    setup()
    const about = await screen.findByRole('region', { name: 'About' })
    expect(within(about).getByText('Lexi web')).toBeInTheDocument()
    expect(within(about).getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/vinicastroo',
    )
    expect(within(about).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/vinicius-castro-da-costa',
    )
  })

  it('opens links in the system browser inside the desktop app', async () => {
    const openExternal = vi.fn(async () => undefined)
    ;(window as { lexi?: unknown }).lexi = { openExternal }
    const { user } = setup()
    await user.click(await screen.findByRole('link', { name: 'GitHub' }))
    expect(openExternal).toHaveBeenCalledWith('https://github.com/vinicastroo')
  })
})
