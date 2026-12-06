import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/components/ui'
import { useDecksQuery } from '@/features/ai/queries'
import { errorMessage } from '@/i18n/errors'
import { getRuntime, openExternal } from '@/lib/runtime'
import { speak, useSpeech } from '@/lib/tts'
import type { Language, Level, Theme } from '@/lib/api-types'
import {
  fetchBackup,
  useImportCsv,
  useResetProgress,
  useSettingsQuery,
  useTestKey,
} from './queries'
import {
  DAILY_GOAL_RANGE,
  fromPercent,
  keyTestFrom,
  NEW_PER_DAY_RANGE,
  parseWhole,
  type ExportState,
  type ImportState,
  type KeyTest,
} from './settings-model'
import { SettingsView } from './SettingsView'
import { useAutoSave, type FieldKey } from './use-auto-save'

/** Typing and dragging save a moment after the last change, not on every keystroke. */
const NUMBER_DEBOUNCE_MS = 600
const SLIDER_DEBOUNCE_MS = 400

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function backupName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `lexi-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`
}

/** 5.1 · Settings: every change saves by itself; theme and language apply at once. */
export function SettingsPage() {
  const { t } = useTranslation('settings')
  const { t: tc } = useTranslation('common')
  const settingsQuery = useSettingsQuery()
  const decksQuery = useDecksQuery()
  const { statuses, save } = useAutoSave()
  const { voices } = useSpeech()
  const testKey = useTestKey()
  const importCsv = useImportCsv()
  const resetProgress = useResetProgress()

  // What the learner is typing or dragging, until it is saved.
  const [dailyDraft, setDailyDraft] = useState<string>()
  const [newDraft, setNewDraft] = useState<string>()
  const [retentionDraft, setRetentionDraft] = useState<number>()
  const [rateDraft, setRateDraft] = useState<number>()
  const [keyDraft, setKeyDraft] = useState('')
  const [keyTest, setKeyTest] = useState<KeyTest>({ status: 'idle' })
  const [importDeck, setImportDeck] = useState<number | null>(null)
  const [importState, setImportState] = useState<ImportState>({ status: 'idle' })
  const [exportState, setExportState] = useState<ExportState>('idle')
  const [resetOpen, setResetOpen] = useState(false)

  const timers = useRef(new Map<FieldKey, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => clearTimeout(timer))
  }, [])
  const later = useCallback((field: FieldKey, ms: number, run: () => void) => {
    clearTimeout(timers.current.get(field))
    timers.current.set(field, setTimeout(run, ms))
  }, [])

  const stored = settingsQuery.data
  const settings = useMemo(
    () =>
      stored && {
        ...stored,
        desired_retention:
          retentionDraft === undefined ? stored.desired_retention : fromPercent(retentionDraft),
        tts_rate: rateDraft ?? stored.tts_rate,
      },
    [stored, retentionDraft, rateDraft],
  )

  const commitNumber = useCallback(
    async (field: 'daily_goal' | 'new_cards_per_day', value: number) => {
      await save(field, { [field]: value }, (current) => ({ ...current, [field]: value }))
      const clear = field === 'daily_goal' ? setDailyDraft : setNewDraft
      clear((draft) => (draft !== undefined && Number(draft) === value ? undefined : draft))
    },
    [save],
  )

  const onNumberChange = (field: 'daily_goal' | 'new_cards_per_day', text: string) => {
    const range = field === 'daily_goal' ? DAILY_GOAL_RANGE : NEW_PER_DAY_RANGE
    ;(field === 'daily_goal' ? setDailyDraft : setNewDraft)(text)
    const value = parseWhole(text, range)
    if (value === null) {
      clearTimeout(timers.current.get(field))
      return
    }
    later(field, NUMBER_DEBOUNCE_MS, () => {
      if (stored && stored[field] === value) {
        ;(field === 'daily_goal' ? setDailyDraft : setNewDraft)(undefined)
        return
      }
      void commitNumber(field, value)
    })
  }

  const onRetentionChange = (percent: number) => {
    setRetentionDraft(percent)
    later('desired_retention', SLIDER_DEBOUNCE_MS, () => {
      const value = fromPercent(percent)
      void save('desired_retention', { desired_retention: value }, (current) => ({
        ...current,
        desired_retention: value,
      })).then(() => setRetentionDraft((draft) => (draft === percent ? undefined : draft)))
    })
  }

  const onRateChange = (rate: number) => {
    const value = Math.round(rate * 10) / 10
    setRateDraft(value)
    later('tts_rate', SLIDER_DEBOUNCE_MS, () => {
      void save('tts_rate', { tts_rate: value }, (current) => ({
        ...current,
        tts_rate: value,
      })).then(() => setRateDraft((draft) => (draft === value ? undefined : draft)))
    })
  }

  const onSaveKey = async () => {
    const ok = await save('ai_key', { ai_api_key: keyDraft.trim() })
    if (ok) {
      setKeyDraft('')
      setKeyTest({ status: 'idle' })
    }
  }

  const onRemoveKey = async () => {
    const ok = await save('ai_key', { ai_api_key: null })
    if (ok) {
      setKeyDraft('')
      setKeyTest({ status: 'idle' })
    }
  }

  const onTestKey = async () => {
    setKeyTest({ status: 'testing' })
    try {
      setKeyTest(keyTestFrom(await testKey.mutateAsync()))
    } catch {
      setKeyTest({ status: 'failed' })
    }
  }

  const onImportFile = async (file: File) => {
    const deckId = importDeck ?? decksQuery.data?.[0]?.id
    if (deckId === undefined) return
    setImportState({ status: 'importing' })
    try {
      const result = await importCsv.mutateAsync({ deckId, file })
      setImportState({ status: 'done', result })
    } catch (error) {
      setImportState({ status: 'error', message: errorMessage(tc, error) })
    }
  }

  const onExport = async () => {
    setExportState('exporting')
    try {
      downloadBlob(await fetchBackup(), backupName(new Date()))
      setExportState('done')
    } catch {
      setExportState('error')
    }
  }

  const onResetConfirm = async () => {
    try {
      await resetProgress.mutateAsync()
      toast.success(t('data.reset.done'))
    } catch {
      toast.error(t('data.reset.failed'))
    } finally {
      setResetOpen(false)
    }
  }

  return (
    <SettingsView
      status={settingsQuery.isPending ? 'loading' : settings ? 'ready' : 'error'}
      onRetry={() => void settingsQuery.refetch()}
      settings={settings}
      fields={statuses}
      dailyGoalText={dailyDraft}
      newPerDayText={newDraft}
      onLevelChange={(level: Level) =>
        void save('level', { level }, (current) => ({ ...current, level }))
      }
      onDailyGoalChange={(text) => onNumberChange('daily_goal', text)}
      onNewPerDayChange={(text) => onNumberChange('new_cards_per_day', text)}
      onRetentionChange={onRetentionChange}
      onThemeChange={(theme: Theme) =>
        void save('theme', { theme }, (current) => ({ ...current, theme }))
      }
      onLanguageChange={(language: Language) =>
        void save('language', { language }, (current) => ({ ...current, language }))
      }
      voices={voices}
      onVoiceChange={(voice) =>
        void save('tts_voice', { tts_voice: voice }, (current) => ({
          ...current,
          tts_voice: voice,
        }))
      }
      onRateChange={onRateChange}
      onTestVoice={() =>
        void speak(t('voice.test.sample'), {
          voiceURI: settings?.tts_voice,
          rate: settings?.tts_rate,
        })
      }
      keyDraft={keyDraft}
      onKeyDraftChange={setKeyDraft}
      onSaveKey={() => void onSaveKey()}
      onRemoveKey={() => void onRemoveKey()}
      onTestKey={() => void onTestKey()}
      keyTest={keyTest}
      onModelChange={(model) =>
        void save('ai_model', { ai_model: model }, (current) => ({
          ...current,
          ai: { ...current.ai, model },
        }))
      }
      decks={decksQuery.data ?? []}
      importDeckId={importDeck ?? decksQuery.data?.[0]?.id ?? null}
      onImportDeckChange={setImportDeck}
      onImportFile={(file) => void onImportFile(file)}
      importState={importState}
      onExport={() => void onExport()}
      exportState={exportState}
      resetOpen={resetOpen}
      resetting={resetProgress.isPending}
      onResetOpenChange={setResetOpen}
      onResetConfirm={() => void onResetConfirm()}
      version={getRuntime().version}
      onOpenLink={(url) => void openExternal(url)}
    />
  )
}
