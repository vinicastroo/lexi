import { useTranslation } from 'react-i18next'
import {
  Banner,
  Button,
  Checkbox,
  Chip,
  EmptyState,
  Field,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  Textarea,
} from '@/components/ui'
import { DialogFrame, type DialogFrameKind } from '@/features/card-editor/DialogFrame'
import { LEVELS } from '@/lib/domain'
import type { DeckOut, GeneratedCard } from '@/lib/api-types'
import {
  blockReason,
  parseCount,
  TEXT_MAX,
  type AiErrorCode,
  type GenerateValues,
} from './generate'

export type GeneratePhase = 'form' | 'generating' | 'result'

export interface GenerateViewProps {
  /** `panel` draws the bare panel (state boards). */
  frame?: DialogFrameKind
  phase: GeneratePhase
  /** The settings say there is no Claude API key yet. */
  noApiKey?: boolean
  values: GenerateValues
  onChange: (patch: Partial<GenerateValues>) => void
  decks: { status: 'loading' | 'error' | 'ready'; items: readonly Pick<DeckOut, 'id' | 'name'>[] }
  /** The last attempt failed with this error (the form is back, values kept). */
  error?: AiErrorCode | 'unknown' | null
  onGenerate: () => void
  /** Closes the dialog. */
  onClose: () => void
  onOpenSettings: () => void
  /** Generating: stop the request and go back to the form. */
  onStop: () => void
  /** Generating for more than 8 seconds. */
  slow?: boolean
  /** Result preview. */
  result?: { cards: readonly GeneratedCard[]; requested: number }
  selected?: ReadonlySet<number>
  onToggle?: (index: number) => void
  onSelectAll?: () => void
  onSelectNone?: () => void
  onBack?: () => void
  onAdd?: () => void
  adding?: boolean
  /** Adding the picked cards failed: selection kept. */
  addFailed?: boolean
  /** Translated message for `error` (the container knows the language). */
  errorText?: string
  shortcut?: string
}

const ERROR_TONE: Record<AiErrorCode | 'unknown', 'danger' | 'warn'> = {
  no_api_key: 'danger',
  invalid_api_key: 'danger',
  billing: 'danger',
  busy: 'warn',
  offline: 'warn',
  bad_output: 'warn',
  unknown: 'warn',
}

const NEEDS_SETTINGS: readonly (AiErrorCode | 'unknown')[] = ['no_api_key', 'invalid_api_key']

/** The "Generate with AI" dialog in every state (PLAN §7.4: pure). */
export function GenerateView({
  frame = 'dialog',
  phase,
  noApiKey,
  values,
  onChange,
  decks,
  error,
  onGenerate,
  onClose,
  onOpenSettings,
  onStop,
  slow,
  result,
  selected = new Set(),
  onToggle,
  onSelectAll,
  onSelectNone,
  onBack,
  onAdd,
  adding,
  addFailed,
  errorText,
  shortcut = 'Ctrl+Enter',
}: GenerateViewProps) {
  const { t } = useTranslation('ai')
  const { t: tc } = useTranslation('common')
  const reason = blockReason(values)
  const count = parseCount(values.count)
  const overBy = values.text.length - TEXT_MAX
  const deckName = decks.items.find((deck) => deck.id === values.deckId)?.name ?? ''

  let body
  let footer
  if (phase === 'generating') {
    body = (
      <div className="flex min-h-[31rem] flex-col gap-4 p-1">
        <div role="status" aria-live="polite" className="flex items-center gap-3">
          <Spinner size={18} className="text-fg-muted" />
          <div>
            <p className="text-body font-semibold text-fg">
              {t('generating.title', { count: count ?? 0 })}
            </p>
            {slow ? <p className="text-small text-fg-muted">{t('generating.slow')}</p> : null}
          </div>
        </div>
        <div aria-hidden className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      </div>
    )
    footer = (
      <Button variant="secondary" onClick={onStop}>
        {t('buttons.cancel')}
      </Button>
    )
  } else if (phase === 'result' && result) {
    const total = result.cards.length
    const picked = selected.size
    body = (
      <div className="flex min-h-[31rem] flex-col gap-3 p-1">
        {addFailed ? <Banner tone="danger">{t('errors.addFailed')}</Banner> : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-body font-semibold text-fg">
              {total < result.requested
                ? t('result.fewer', { got: total, asked: result.requested })
                : t('result.all', { count: total })}
            </h3>
            <p className="text-small text-fg-muted" aria-live="polite">
              {t('result.selected', { selected: picked })}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={picked === total ? onSelectNone : onSelectAll}
            disabled={adding}
          >
            {picked === total ? t('buttons.selectNone') : t('buttons.selectAll')}
          </Button>
        </div>
        <ul
          aria-label={t('result.list')}
          className="flex max-h-[26rem] flex-col divide-y divide-divider overflow-y-auto rounded-lg border border-border"
        >
          {result.cards.map((card, index) => (
            <li key={`${card.front}-${index}`} className="px-3 py-2.5">
              <Checkbox
                className="w-full"
                checked={selected.has(index)}
                disabled={adding}
                onChange={() => onToggle?.(index)}
                label={
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-semibold">{card.front}</span>
                    <span className="text-fg-muted">{card.back}</span>
                    {card.duplicate ? <Chip tone="warn">{t('result.duplicate')}</Chip> : null}
                  </span>
                }
                description={
                  card.example ? <span className="line-clamp-2 block">{card.example}</span> : null
                }
              />
            </li>
          ))}
        </ul>
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" onClick={onBack} disabled={adding}>
          {t('buttons.back')}
        </Button>
        <Button
          variant="primary"
          loading={adding}
          disabled={picked === 0}
          onClick={onAdd}
          title={picked === 0 ? t('buttons.addNone') : undefined}
        >
          {picked === 0
            ? t('buttons.addNone')
            : t('buttons.add', { count: picked, deck: shortName(deckName) })}
        </Button>
      </>
    )
  } else if (noApiKey) {
    body = (
      <div className="flex min-h-[31rem] items-center p-1">
        <EmptyState
          mascot="think"
          title={t('noKey.title')}
          description={t('noKey.body')}
          actions={
            <Button variant="primary" onClick={onOpenSettings}>
              {t('noKey.action')}
            </Button>
          }
        />
      </div>
    )
    footer = (
      <Button variant="ghost" onClick={onClose}>
        {tc('buttons.cancel')}
      </Button>
    )
  } else {
    body = (
      <div className="flex min-h-[31rem] flex-col gap-4 p-1">
        {error ? (
          <Banner
            tone={ERROR_TONE[error]}
            action={
              NEEDS_SETTINGS.includes(error) ? (
                <Button size="sm" variant="secondary" onClick={onOpenSettings}>
                  {tc('buttons.openSettings')}
                </Button>
              ) : undefined
            }
          >
            {errorText}
          </Banner>
        ) : null}
        <Field
          label={t('text.label')}
          hint={t('text.hint')}
          counter={{ value: values.text.length, max: TEXT_MAX }}
          error={
            reason === 'tooLong' ? t('text.tooLong', { over: overBy, max: TEXT_MAX }) : undefined
          }
        >
          <Textarea
            value={values.text}
            onChange={(event) => onChange({ text: event.target.value })}
            minRows={6}
            maxRows={6}
            autoFocus
            placeholder={t('text.placeholder')}
          />
        </Field>
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <Field
            label={t('deck.label')}
            error={
              decks.status === 'error'
                ? t('deck.loadError')
                : decks.status === 'ready' && decks.items.length === 0
                  ? t('deck.none')
                  : undefined
            }
          >
            <Select
              value={values.deckId ?? ''}
              disabled={decks.status !== 'ready' || decks.items.length === 0}
              onChange={(event) => onChange({ deckId: Number(event.target.value) })}
            >
              {decks.status === 'loading' ? <option value="">{t('deck.loading')}</option> : null}
              {decks.items.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t('count.label')}
            hint={reason === 'count' ? undefined : t('count.hint')}
            error={reason === 'count' ? t('count.invalid') : undefined}
          >
            <Input
              inputMode="numeric"
              value={values.count}
              onChange={(event) => onChange({ count: event.target.value })}
            />
          </Field>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-small font-semibold text-fg">{t('level.label')}</p>
          <SegmentedControl
            label={t('level.label')}
            value={values.level}
            onChange={(level) => onChange({ level })}
            options={LEVELS.map((level) => ({ value: level, label: tc(`levels.${level}.name`) }))}
          />
        </div>
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" onClick={onClose}>
          {tc('buttons.cancel')}
        </Button>
        <Button variant="primary" kbd={shortcut} disabled={reason !== null} onClick={onGenerate}>
          {t('buttons.generate')}
        </Button>
      </>
    )
  }

  return (
    <DialogFrame
      kind={frame}
      size="lg"
      title={t('title')}
      description={t('description')}
      footer={footer}
    >
      {body}
    </DialogFrame>
  )
}

const NAME_IN_BUTTON = 28

/** Deck names can be long ("Phrasal verbs for remote meetings, ..."): the button keeps one line. */
function shortName(name: string): string {
  return name.length > NAME_IN_BUTTON ? `${name.slice(0, NAME_IN_BUTTON - 1).trimEnd()}…` : name
}
