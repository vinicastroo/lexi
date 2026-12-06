import { Download, Monitor, Moon, Sun, Upload, Volume2 } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Banner,
  Button,
  ConfirmDialog,
  ErrorState,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Slider,
  Spinner,
} from '@/components/ui'
import { PageHeader } from '@/components/domain'
import type { DeckOut, Language, Level, SettingsOut, Theme } from '@/lib/api-types'
import { LEVELS } from '@/lib/domain'
import { useFormat } from '@/lib/use-format'
import { SettingRow, SettingsSection } from './SettingRow'
import {
  DAILY_GOAL_RANGE,
  GITHUB_URL,
  LINKEDIN_URL,
  MODELS,
  NEW_PER_DAY_RANGE,
  parseWhole,
  RATE_RANGE,
  RETENTION_RANGE,
  keyPlaceholder,
  toPercent,
  type ExportState,
  type ImportState,
  type KeyTest,
  type SectionKey,
  type VoiceOption,
} from './settings-model'
import type { FieldKey, FieldStatus } from './use-auto-save'

export interface SettingsViewProps {
  status: 'loading' | 'error' | 'ready'
  onRetry?: () => void
  settings?: SettingsOut
  /** Save state of each field ("Saved" check, spinner, error). */
  fields?: Partial<Record<FieldKey, FieldStatus>>
  /** Text typed in the number fields (they save once it is a valid number). */
  dailyGoalText?: string
  newPerDayText?: string
  onLevelChange: (level: Level) => void
  onDailyGoalChange: (text: string) => void
  onNewPerDayChange: (text: string) => void
  onRetentionChange: (percent: number) => void
  onThemeChange: (theme: Theme) => void
  onLanguageChange: (language: Language) => void
  /** English voices installed on the system. */
  voices?: readonly VoiceOption[]
  onVoiceChange: (voiceURI: string | null) => void
  onRateChange: (rate: number) => void
  onTestVoice: () => void
  /** Claude API key. */
  keyDraft?: string
  onKeyDraftChange: (value: string) => void
  onSaveKey: () => void
  onRemoveKey: () => void
  onTestKey: () => void
  keyTest?: KeyTest
  onModelChange: (model: string) => void
  /** Data. */
  decks?: readonly Pick<DeckOut, 'id' | 'name'>[]
  importDeckId?: number | null
  onImportDeckChange: (deckId: number) => void
  onImportFile: (file: File) => void
  importState?: ImportState
  onExport: () => void
  exportState?: ExportState
  resetOpen?: boolean
  resetting?: boolean
  onResetOpenChange: (open: boolean) => void
  onResetConfirm: () => void
  /** About. */
  version: string
  onOpenLink: (url: string) => void
  /** Show only some sections (state boards). */
  only?: readonly SectionKey[]
}

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon } as const

/** 5.1 · Settings in every state (PLAN §7.4: pure). */
export function SettingsView({
  status,
  onRetry,
  settings,
  fields = {},
  dailyGoalText,
  newPerDayText,
  onLevelChange,
  onDailyGoalChange,
  onNewPerDayChange,
  onRetentionChange,
  onThemeChange,
  onLanguageChange,
  voices = [],
  onVoiceChange,
  onRateChange,
  onTestVoice,
  keyDraft = '',
  onKeyDraftChange,
  onSaveKey,
  onRemoveKey,
  onTestKey,
  keyTest = { status: 'idle' },
  onModelChange,
  decks = [],
  importDeckId = null,
  onImportDeckChange,
  onImportFile,
  importState = { status: 'idle' },
  onExport,
  exportState = 'idle',
  resetOpen = false,
  resetting,
  onResetOpenChange,
  onResetConfirm,
  version,
  onOpenLink,
  only,
}: SettingsViewProps) {
  const { t } = useTranslation('settings')
  const { t: tc } = useTranslation('common')
  const format = useFormat()
  const uid = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const show = (key: SectionKey) => !only || only.includes(key)
  const id = (name: string) => `${uid}-${name}`

  const header = <PageHeader title={t('title')} description={t('description')} />

  if (status === 'loading') {
    return (
      <div className="flex flex-col gap-6" aria-busy>
        {header}
        {[4, 3, 3].map((rows, index) => (
          <div key={index} className="rounded-lg border border-border bg-surface p-6">
            <Skeleton className="h-6 w-32" />
            <div className="mt-4 flex flex-col gap-4">
              {Array.from({ length: rows }, (_, row) => (
                <div key={row} className="grid grid-cols-[15rem_1fr] gap-8">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (status === 'error' || !settings) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState
          title={t('loadError.title')}
          description={t('loadError.description')}
          onRetry={onRetry}
        />
      </div>
    )
  }

  const dailyText = dailyGoalText ?? String(settings.daily_goal)
  const newText = newPerDayText ?? String(settings.new_cards_per_day)
  const dailyValid = parseWhole(dailyText, DAILY_GOAL_RANGE) !== null
  const newValid = parseWhole(newText, NEW_PER_DAY_RANGE) !== null
  const percent = toPercent(settings.desired_retention)
  const hasKey = settings.ai.has_api_key
  const hasVoice = voices.length > 0
  const keyBusy = fields.ai_key?.state === 'saving'
  const modelOptions = MODELS.includes(settings.ai.model as (typeof MODELS)[number])
    ? MODELS
    : [settings.ai.model, ...MODELS]

  return (
    <div className="flex flex-col gap-6">
      {header}

      {show('study') ? (
        <SettingsSection id="study" title={t('study.title')} description={t('study.description')}>
          <SettingRow
            label={t('study.level.label')}
            hint={t('study.level.hint')}
            status={fields.level}
          >
            <SegmentedControl
              label={t('study.level.label')}
              value={settings.level}
              onChange={onLevelChange}
              options={LEVELS.map((level) => ({
                value: level,
                label: `${tc(`levels.${level}.name`)} · ${tc(`levels.${level}.cefr`)}`,
              }))}
            />
          </SettingRow>
          <SettingRow
            label={t('study.dailyGoal.label')}
            hint={t('study.dailyGoal.hint')}
            htmlFor={id('goal')}
            status={fields.daily_goal}
            error={dailyValid ? undefined : t('study.dailyGoal.invalid')}
          >
            <Input
              id={id('goal')}
              inputMode="numeric"
              className="w-28"
              value={dailyText}
              invalid={!dailyValid}
              onChange={(event) => onDailyGoalChange(event.target.value)}
            />
          </SettingRow>
          <SettingRow
            label={t('study.newPerDay.label')}
            hint={t('study.newPerDay.hint')}
            htmlFor={id('new')}
            status={fields.new_cards_per_day}
            error={newValid ? undefined : t('study.newPerDay.invalid')}
          >
            <Input
              id={id('new')}
              inputMode="numeric"
              className="w-28"
              value={newText}
              invalid={!newValid}
              onChange={(event) => onNewPerDayChange(event.target.value)}
            />
          </SettingRow>
          <SettingRow
            label={t('study.retention.label')}
            hint={t('study.retention.hint')}
            htmlFor={id('retention')}
            status={fields.desired_retention}
          >
            <div className="flex items-center gap-3">
              <Slider
                id={id('retention')}
                min={RETENTION_RANGE.min}
                max={RETENTION_RANGE.max}
                value={percent}
                valueText={format.percent(percent / 100)}
                onValueChange={onRetentionChange}
              />
              <output
                htmlFor={id('retention')}
                className="w-12 shrink-0 text-right font-mono text-body text-fg"
              >
                {format.percent(percent / 100)}
              </output>
            </div>
            <p className="mt-2 text-small text-fg-muted">
              {t('study.retention.explain', {
                percent: format.percent(percent / 100),
                hits: Math.round(percent / 10),
              })}
            </p>
          </SettingRow>
        </SettingsSection>
      ) : null}

      {show('appearance') ? (
        <SettingsSection
          id="appearance"
          title={t('appearance.title')}
          description={t('appearance.description')}
        >
          <SettingRow label={t('appearance.theme.label')} status={fields.theme}>
            <SegmentedControl
              label={t('appearance.theme.label')}
              value={settings.theme}
              onChange={onThemeChange}
              options={(['system', 'light', 'dark'] as const).map((theme) => {
                const Icon = THEME_ICONS[theme]
                return {
                  value: theme,
                  label: t(`appearance.theme.${theme}`),
                  icon: <Icon aria-hidden size={16} strokeWidth={1.75} />,
                }
              })}
            />
          </SettingRow>
          <SettingRow label={t('appearance.language.label')} status={fields.language}>
            <SegmentedControl
              label={t('appearance.language.label')}
              value={settings.language}
              onChange={onLanguageChange}
              options={(['system', 'en', 'pt-BR'] as const).map((language) => ({
                value: language,
                label: t(`appearance.language.${language}`),
              }))}
            />
          </SettingRow>
        </SettingsSection>
      ) : null}

      {show('voice') ? (
        <SettingsSection id="voice" title={t('voice.title')} description={t('voice.description')}>
          <SettingRow
            label={t('voice.voice.label')}
            hint={t('voice.voice.hint')}
            htmlFor={id('voice')}
            status={fields.tts_voice}
          >
            <Select
              id={id('voice')}
              value={settings.tts_voice ?? ''}
              disabled={!hasVoice}
              onChange={(event) => onVoiceChange(event.target.value || null)}
            >
              <option value="">{t('voice.voice.auto')}</option>
              {voices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </Select>
            {hasVoice ? null : (
              <Banner tone="info" title={t('voice.none.title')} className="mt-3">
                {t('voice.none.body')}
              </Banner>
            )}
          </SettingRow>
          <SettingRow label={t('voice.rate.label')} htmlFor={id('rate')} status={fields.tts_rate}>
            <div className="flex items-center gap-3">
              <Slider
                id={id('rate')}
                min={RATE_RANGE.min}
                max={RATE_RANGE.max}
                step={RATE_RANGE.step}
                value={settings.tts_rate}
                valueText={t('voice.rate.value', { rate: settings.tts_rate.toFixed(1) })}
                disabled={!hasVoice}
                onValueChange={onRateChange}
              />
              <output
                htmlFor={id('rate')}
                className="w-12 shrink-0 text-right font-mono text-body text-fg"
              >
                {t('voice.rate.value', { rate: settings.tts_rate.toFixed(1) })}
              </output>
            </div>
          </SettingRow>
          <SettingRow label={t('voice.test.label')} noBadge>
            <Button
              variant="secondary"
              icon={<Volume2 aria-hidden size={16} strokeWidth={1.75} />}
              disabled={!hasVoice}
              onClick={onTestVoice}
            >
              {t('voice.test.button')}
            </Button>
          </SettingRow>
        </SettingsSection>
      ) : null}

      {show('ai') ? (
        <SettingsSection id="ai" title={t('ai.title')} description={t('ai.description')}>
          <SettingRow
            label={t('ai.key.label')}
            hint={hasKey ? t('ai.key.hintSet') : t('ai.key.hintEmpty')}
            htmlFor={id('key')}
            status={fields.ai_key}
          >
            <Input
              id={id('key')}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={keyDraft}
              placeholder={
                hasKey ? keyPlaceholder(settings.ai.api_key_hint) : t('ai.key.placeholder')
              }
              onChange={(event) => onKeyDraftChange(event.target.value)}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={keyDraft.trim() === '' || keyBusy}
                loading={keyBusy}
                onClick={onSaveKey}
              >
                {t('ai.key.save')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasKey || keyDraft.trim() !== '' || keyTest.status === 'testing'}
                loading={keyTest.status === 'testing'}
                onClick={onTestKey}
              >
                {t('ai.key.test')}
              </Button>
              {hasKey ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger-text"
                  disabled={keyBusy}
                  onClick={onRemoveKey}
                >
                  {t('ai.key.remove')}
                </Button>
              ) : null}
            </div>
            <KeyTestLine test={keyTest} />
          </SettingRow>
          <SettingRow
            label={t('ai.model.label')}
            hint={t('ai.model.hint')}
            htmlFor={id('model')}
            status={fields.ai_model}
          >
            <Select
              id={id('model')}
              value={settings.ai.model}
              onChange={(event) => onModelChange(event.target.value)}
            >
              {modelOptions.map((model) => (
                <option key={model} value={model}>
                  {model === 'claude-haiku-5-5'
                    ? t('ai.model.haiku')
                    : model === 'claude-sonnet-5-5'
                      ? t('ai.model.sonnet')
                      : model}
                </option>
              ))}
            </Select>
          </SettingRow>
        </SettingsSection>
      ) : null}

      {show('data') ? (
        <SettingsSection id="data" title={t('data.title')} description={t('data.description')}>
          <SettingRow label={t('data.import.label')} hint={t('data.import.hint')} noBadge>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label={t('data.import.deck')}
                className="w-56"
                value={importDeckId ?? ''}
                disabled={decks.length === 0}
                onChange={(event) => onImportDeckChange(Number(event.target.value))}
              >
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </Select>
              <Button
                variant="secondary"
                icon={<Upload aria-hidden size={16} strokeWidth={1.75} />}
                loading={importState.status === 'importing'}
                disabled={importDeckId === null}
                onClick={() => fileInput.current?.click()}
              >
                {t('data.import.choose')}
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                tabIndex={-1}
                aria-label={t('data.import.choose')}
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) onImportFile(file)
                }}
              />
            </div>
            {decks.length === 0 ? (
              <p className="mt-2 text-small text-fg-muted">{t('data.import.noDecks')}</p>
            ) : null}
            <ImportLine state={importState} />
          </SettingRow>
          <SettingRow label={t('data.export.label')} hint={t('data.export.hint')} noBadge>
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                icon={<Download aria-hidden size={16} strokeWidth={1.75} />}
                loading={exportState === 'exporting'}
                onClick={onExport}
              >
                {t('data.export.button')}
              </Button>
              <span role="status" className="text-small text-fg-muted">
                {exportState === 'done' ? t('data.export.done') : null}
              </span>
              {exportState === 'error' ? (
                <span role="alert" className="text-small text-danger-text">
                  {t('data.export.failed')}
                </span>
              ) : null}
            </div>
          </SettingRow>
          <SettingRow label={t('data.reset.label')} hint={t('data.reset.hint')} noBadge>
            <Button
              variant="secondary"
              className="text-danger-text"
              onClick={() => onResetOpenChange(true)}
            >
              {t('data.reset.button')}
            </Button>
          </SettingRow>
        </SettingsSection>
      ) : null}

      {show('about') ? (
        <SettingsSection id="about" title={t('about.title')}>
          <div className="py-4">
            <p className="text-body font-semibold text-fg">{t('about.version', { version })}</p>
            <p className="mt-0.5 text-body text-fg-muted">{t('about.tagline')}</p>
            <p className="mt-0.5 text-body text-fg-muted">{t('about.madeBy')}</p>
            <p className="mt-3 flex items-center gap-4 text-body font-semibold">
              <ExternalLink url={GITHUB_URL} onOpen={onOpenLink}>
                {t('about.github')}
              </ExternalLink>
              <ExternalLink url={LINKEDIN_URL} onOpen={onOpenLink}>
                {t('about.linkedin')}
              </ExternalLink>
            </p>
          </div>
        </SettingsSection>
      ) : null}

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={onResetOpenChange}
        danger
        loading={resetting}
        title={t('data.reset.title')}
        description={t('data.reset.body')}
        confirmLabel={t('data.reset.confirm')}
        onConfirm={onResetConfirm}
      />
    </div>
  )
}

function ExternalLink({
  url,
  onOpen,
  children,
}: {
  url: string
  onOpen: (url: string) => void
  children: ReactNode
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      onClick={(event) => {
        // In the desktop app the system browser opens it; in a browser the link works as is.
        if (window.lexi) {
          event.preventDefault()
          onOpen(url)
        }
      }}
      className="rounded-sm text-fg underline decoration-border-hover underline-offset-4 transition-[text-decoration-color] duration-(--duration-quick) hover:decoration-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {children}
    </a>
  )
}

function KeyTestLine({ test }: { test: KeyTest }) {
  const { t } = useTranslation('settings')
  if (test.status === 'idle') return <div aria-live="polite" />
  if (test.status === 'testing') {
    return (
      <p role="status" className="mt-3 flex items-center gap-2 text-small text-fg-muted">
        <Spinner size={14} />
        {t('ai.test.testing')}
      </p>
    )
  }
  const tone = test.status === 'works' ? 'success' : test.status === 'rejected' ? 'danger' : 'warn'
  return (
    <Banner tone={tone} className="mt-3">
      {t(`ai.test.${test.status}`)}
    </Banner>
  )
}

function ImportLine({ state }: { state: ImportState }) {
  const { t } = useTranslation('settings')
  if (state.status === 'idle') return null
  if (state.status === 'importing') {
    return (
      <p role="status" className="mt-3 flex items-center gap-2 text-small text-fg-muted">
        <Spinner size={14} />
        {t('data.import.importing')}
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <Banner tone="danger" className="mt-3">
        {state.message}
      </Banner>
    )
  }
  const { result } = state
  const shown = result.errors.slice(0, 5)
  return (
    <Banner tone={result.imported > 0 ? 'success' : 'warn'} className="mt-3">
      <p className="font-semibold">
        {t('data.import.result', { imported: result.imported, skipped: result.skipped })}
      </p>
      {shown.length > 0 ? (
        <ul className="mt-1 list-none text-small">
          {shown.map((entry) => (
            <li key={`${entry.line}-${entry.message}`}>
              {t('data.import.lines', { line: entry.line, message: entry.message })}
            </li>
          ))}
        </ul>
      ) : null}
    </Banner>
  )
}
