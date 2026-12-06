import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getEnglishVoices, playPronunciation, speak, stop, useSpeech } from './tts'

const voice = (voiceURI: string, lang: string) =>
  ({ voiceURI, lang, name: voiceURI }) as SpeechSynthesisVoice

let synth: {
  getVoices: ReturnType<typeof vi.fn>
  speak: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
}
let lastUtterance: {
  text: string
  lang: string
  rate: number
  voice?: SpeechSynthesisVoice
  onend?: () => void
  onerror?: () => void
}

beforeEach(() => {
  synth = {
    getVoices: vi.fn(() => [voice('pt', 'pt-BR'), voice('us', 'en-US'), voice('uk', 'en-GB')]),
    speak: vi.fn((utterance: typeof lastUtterance) => {
      lastUtterance = utterance
    }),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = ''
      rate = 1
      voice?: SpeechSynthesisVoice
      onend?: () => void
      onerror?: () => void
      constructor(public text: string) {}
    },
  )
})

afterEach(() => {
  Reflect.deleteProperty(window, 'speechSynthesis')
})

describe('tts', () => {
  it('lists only English voices', () => {
    expect(getEnglishVoices().map((v) => v.voiceURI)).toEqual(['us', 'uk'])
  })

  it('speaks with the chosen voice and rate, cancelling what was playing', () => {
    expect(speak('hello', { voiceURI: 'uk', rate: 0.8 })).toBe(true)
    expect(synth.cancel).toHaveBeenCalled()
    expect(lastUtterance).toMatchObject({ text: 'hello', rate: 0.8, lang: 'en-GB' })
    expect(lastUtterance.voice?.voiceURI).toBe('uk')
  })

  it('falls back to the first English voice', () => {
    speak('hello', { voiceURI: 'missing' })
    expect(lastUtterance.voice?.voiceURI).toBe('us')
  })

  it('reports false for empty text or no speech support', () => {
    expect(speak('   ')).toBe(false)
    Reflect.deleteProperty(window, 'speechSynthesis')
    expect(speak('hello')).toBe(false)
    expect(getEnglishVoices()).toEqual([])
    expect(() => stop()).not.toThrow()
  })

  it('calls onEnd when speech ends or fails', () => {
    const onEnd = vi.fn()
    speak('hello', { onEnd })
    lastUtterance.onend?.()
    lastUtterance.onerror?.()
    expect(onEnd).toHaveBeenCalledTimes(2)
  })

  it('useSpeech tracks voices and the speaking flag', () => {
    const { result, unmount } = renderHook(() => useSpeech())
    expect(result.current.hasVoice).toBe(true)
    expect(result.current.speaking).toBe(false)
    act(() => {
      result.current.speak('hi')
    })
    expect(result.current.speaking).toBe(true)
    act(() => lastUtterance.onend?.())
    expect(result.current.speaking).toBe(false)
    act(() => {
      result.current.speak('hi')
      result.current.stop()
    })
    expect(result.current.speaking).toBe(false)
    unmount()
    expect(synth.removeEventListener).toHaveBeenCalledWith('voiceschanged', expect.any(Function))
  })

  it('useSpeech refreshes when the browser loads voices late', () => {
    synth.getVoices.mockReturnValue([])
    const { result } = renderHook(() => useSpeech())
    expect(result.current.hasVoice).toBe(false)
    synth.getVoices.mockReturnValue([voice('us', 'en-US')])
    const refresh = synth.addEventListener.mock.calls.find(
      ([name]) => name === 'voiceschanged',
    )![1] as () => void
    act(() => refresh())
    expect(result.current.hasVoice).toBe(true)
  })
})

describe('playPronunciation', () => {
  it('plays the recording when there is one', async () => {
    const play = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal(
      'Audio',
      class {
        play = play
        pause = vi.fn()
        onended: (() => void) | null = null
      },
    )
    await expect(playPronunciation({ audioUrl: 'https://x/a.mp3', text: 'hello' })).resolves.toBe(
      'audio',
    )
    expect(synth.speak).not.toHaveBeenCalled()
  })

  it('falls back to the system voice when the audio fails', async () => {
    vi.stubGlobal(
      'Audio',
      class {
        play = vi.fn().mockRejectedValue(new Error('offline'))
        pause = vi.fn()
      },
    )
    await expect(playPronunciation({ audioUrl: 'https://x/a.mp3', text: 'hello' })).resolves.toBe(
      'tts',
    )
    expect(synth.speak).toHaveBeenCalled()
  })

  it('uses the system voice without a URL, and says none when nothing can speak', async () => {
    await expect(playPronunciation({ text: 'hello' })).resolves.toBe('tts')
    Reflect.deleteProperty(window, 'speechSynthesis')
    await expect(playPronunciation({ text: 'hello' })).resolves.toBe('none')
  })
})
