/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import type { Board } from '@/boards/types'
import { SettingsView, type SettingsViewProps } from './SettingsView'
import { baseSettings, boardDecks, noKeySettings, voices } from './fixtures'

const noop = () => undefined

function Base(props: Partial<SettingsViewProps>) {
  return (
    <SettingsView
      status="ready"
      settings={baseSettings}
      voices={voices}
      decks={boardDecks}
      importDeckId={1}
      version="0.1.0"
      onLevelChange={noop}
      onDailyGoalChange={noop}
      onNewPerDayChange={noop}
      onRetentionChange={noop}
      onThemeChange={noop}
      onLanguageChange={noop}
      onVoiceChange={noop}
      onRateChange={noop}
      onTestVoice={noop}
      onKeyDraftChange={noop}
      onSaveKey={noop}
      onRemoveKey={noop}
      onTestKey={noop}
      onModelChange={noop}
      onImportDeckChange={noop}
      onImportFile={noop}
      onExport={noop}
      onResetOpenChange={noop}
      onResetConfirm={noop}
      onOpenLink={noop}
      {...props}
    />
  )
}

const section = '5.1 · Settings'

function board(slug: string, state: string, render: () => React.ReactNode): Board {
  return {
    id: `5.1-settings-${slug}`,
    title: `5.1 · Settings · ${state}`,
    section,
    layout: 'app',
    nav: 'settings',
    render,
  }
}

export const boards: Board[] = [
  board('default', 'default', () => <Base />),
  board('auto-save', 'auto save', () => (
    <Base
      fields={{
        level: { state: 'saved' },
        daily_goal: { state: 'error' },
        desired_retention: { state: 'saving' },
      }}
      dailyGoalText="45"
    />
  )),
  board('invalid-number', 'invalid number', () => <Base dailyGoalText="9000" />),
  board('appearance', 'appearance', () => (
    <Base only={['appearance', 'voice']} fields={{ theme: { state: 'saved' } }} />
  )),
  board('api-key-empty', 'API key empty', () => <Base settings={noKeySettings} only={['ai']} />),
  board('api-key-set', 'API key set', () => <Base only={['ai']} />),
  board('api-key-typing', 'API key typed', () => (
    <Base only={['ai']} keyDraft="sk-ant-api03-Zk9XmQ2rT7" />
  )),
  board('api-key-testing', 'API key testing', () => (
    <Base only={['ai']} keyTest={{ status: 'testing' }} />
  )),
  board('api-key-works', 'API key works', () => (
    <Base only={['ai']} keyTest={{ status: 'works' }} />
  )),
  board('api-key-rejected', 'API key rejected', () => (
    <Base only={['ai']} keyTest={{ status: 'rejected' }} />
  )),
  board('api-key-offline', "API key can't be tested offline", () => (
    <Base only={['ai']} keyTest={{ status: 'offline' }} />
  )),
  board('no-voice', 'no English voice', () => (
    <Base only={['voice']} voices={[]} settings={{ ...baseSettings, tts_voice: null }} />
  )),
  board('data', 'data', () => (
    <Base
      only={['data', 'about']}
      importState={{
        status: 'done',
        result: {
          imported: 118,
          skipped: 2,
          errors: [
            { line: 14, message: 'Already in this deck: bring up', reason: 'duplicate' },
            { line: 87, message: 'Already in this deck: wrap up', reason: 'duplicate' },
          ],
        },
      }}
      exportState="done"
    />
  )),
  board('reset-progress', 'reset progress', () => <Base resetOpen />),
  board('loading', 'first load', () => <Base status="loading" settings={undefined} />),
  board('error', "couldn't load", () => (
    <Base status="error" settings={undefined} onRetry={noop} />
  )),
]
