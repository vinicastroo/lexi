import type { SettingsOut } from '@/lib/api-types'
import type { VoiceOption } from './settings-model'

export const baseSettings: SettingsOut = {
  daily_goal: 30,
  new_cards_per_day: 15,
  desired_retention: 0.9,
  level: 'intermediate',
  theme: 'system',
  language: 'en',
  tts_voice: 'Microsoft Aria Online (Natural) - English (United States)',
  tts_rate: 1,
  ai: { model: 'claude-haiku-5-5', has_api_key: true, api_key_hint: '…1234' },
}

export const noKeySettings: SettingsOut = {
  ...baseSettings,
  ai: { model: 'claude-haiku-5-5', has_api_key: false, api_key_hint: null },
}

export const voices: VoiceOption[] = [
  {
    voiceURI: 'Microsoft Aria Online (Natural) - English (United States)',
    name: 'Microsoft Aria Online (Natural)',
    lang: 'en-US',
  },
  {
    voiceURI: 'Microsoft Guy Online (Natural)',
    name: 'Microsoft Guy Online (Natural)',
    lang: 'en-US',
  },
  {
    voiceURI: 'Microsoft Sonia Online (Natural)',
    name: 'Microsoft Sonia Online (Natural)',
    lang: 'en-GB',
  },
]

export const boardDecks = [
  { id: 1, name: 'Phrasal verbs for remote meetings, async stand-ups and 1:1s with your manager' },
  { id: 2, name: 'Work · Basic' },
  { id: 3, name: 'Job interview English' },
]
