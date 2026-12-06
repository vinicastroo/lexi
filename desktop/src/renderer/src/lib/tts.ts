import { useCallback, useEffect, useState } from 'react'

export interface SpeakOptions {
  voiceURI?: string | null
  rate?: number
  onEnd?: () => void
}

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
    ? window.speechSynthesis
    : null
}

/** English voices installed on the system (empty when none or no speech support). */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  return (synth()?.getVoices() ?? []).filter((voice) => voice.lang.toLowerCase().startsWith('en'))
}

export function speak(text: string, { voiceURI, rate = 1, onEnd }: SpeakOptions = {}): boolean {
  const engine = synth()
  if (!engine || !text.trim()) return false
  engine.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = rate
  const voices = getEnglishVoices()
  const voice = (voiceURI && voices.find((v) => v.voiceURI === voiceURI)) || voices[0]
  if (voice) {
    utterance.voice = voice
    utterance.lang = voice.lang
  }
  utterance.onend = () => onEnd?.()
  utterance.onerror = () => onEnd?.()
  engine.speak(utterance)
  return true
}

export function stop(): void {
  synth()?.cancel()
}

/** English voices (kept fresh: browsers load them late) and a `speaking` flag. */
export function useSpeech() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getEnglishVoices())
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    const engine = synth()
    if (!engine) return
    const refresh = () => setVoices(getEnglishVoices())
    refresh()
    engine.addEventListener?.('voiceschanged', refresh)
    return () => engine.removeEventListener?.('voiceschanged', refresh)
  }, [])

  const say = useCallback((text: string, options: Omit<SpeakOptions, 'onEnd'> = {}) => {
    const started = speak(text, { ...options, onEnd: () => setSpeaking(false) })
    setSpeaking(started)
    return started
  }, [])

  const halt = useCallback(() => {
    stop()
    setSpeaking(false)
  }, [])

  return { voices, hasVoice: voices.length > 0, speaking, speak: say, stop: halt }
}

export interface PronunciationRequest extends Omit<SpeakOptions, 'onEnd'> {
  audioUrl?: string | null
  text: string
  onEnd?: () => void
}

let currentAudio: HTMLAudioElement | null = null

/**
 * Plays the recorded pronunciation when there is one and falls back to the
 * system voice when it is missing or fails (offline, blocked URL).
 */
export async function playPronunciation({
  audioUrl,
  text,
  onEnd,
  ...voice
}: PronunciationRequest): Promise<'audio' | 'tts' | 'none'> {
  stop()
  currentAudio?.pause()
  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl)
      currentAudio = audio
      audio.onended = () => onEnd?.()
      await audio.play()
      return 'audio'
    } catch {
      currentAudio = null
    }
  }
  return speak(text, { ...voice, onEnd }) ? 'tts' : 'none'
}
