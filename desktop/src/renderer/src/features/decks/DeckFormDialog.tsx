import { zodResolver } from '@hookform/resolvers/zod'
import { useId, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { CoverArt, DeckTile } from '@/components/domain'
import {
  Banner,
  Button,
  Dialog,
  DialogContent,
  DialogPanel,
  Field,
  Input,
  Select,
  Textarea,
} from '@/components/ui'
import { cn } from '@/lib/cn'
import {
  COVER_KEYS,
  DECK_CLASSES,
  DECK_COLORS,
  LEVELS,
  TOPIC_DEFAULTS,
  TOPICS,
  type CoverKey,
  type DeckColor,
  type Topic,
} from '@/lib/domain'
import {
  DECK_DESCRIPTION_MAX,
  DECK_NAME_MAX,
  DEFAULT_DECK_FORM,
  deckFormSchema,
  type DeckFormValues,
} from './deck-form'

export interface DeckFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  /** Starting values (edit mode: the deck being edited). */
  initialValues?: Partial<DeckFormValues>
  /** Real counts for the preview tile (edit mode). A new deck is empty. */
  previewCounts?: { total: number; due: number; new: number; mastery: number }
  saving?: boolean
  /** "Couldn't save": shown in a banner, the values stay. */
  errorMessage?: string | null
  onSubmit: (values: DeckFormValues) => void
  /** Boards: draw only the panel, without the portal and overlay. */
  asPanel?: boolean
}

/** 2.1 · New deck dialog (and Edit deck): name, environment, level, cover, colour and a live tile. */
export function DeckFormDialog({
  open,
  onOpenChange,
  mode,
  initialValues,
  previewCounts,
  saving = false,
  errorMessage,
  onSubmit,
  asPanel = false,
}: DeckFormDialogProps) {
  const { t } = useTranslation('decks')
  const { t: tc } = useTranslation('common')
  const formId = useId()
  const title = mode === 'create' ? t('form.createTitle') : t('form.editTitle')
  const footer = (
    <>
      <Button disabled={saving} onClick={() => onOpenChange(false)}>
        {tc('buttons.cancel')}
      </Button>
      <Button variant="primary" type="submit" form={formId} loading={saving}>
        {mode === 'create' ? t('form.create') : tc('buttons.save')}
      </Button>
    </>
  )
  const body = (
    <DeckForm
      formId={formId}
      initialValues={initialValues}
      previewCounts={previewCounts}
      saving={saving}
      errorMessage={errorMessage}
      onSubmit={onSubmit}
    />
  )
  if (asPanel) {
    return (
      <DialogPanel title={title} size="lg" footer={footer}>
        {body}
      </DialogPanel>
    )
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? undefined : onOpenChange(next))}>
      <DialogContent title={title} size="lg" footer={footer}>
        {body}
      </DialogContent>
    </Dialog>
  )
}

interface DeckFormProps {
  formId: string
  initialValues?: Partial<DeckFormValues>
  previewCounts?: DeckFormDialogProps['previewCounts']
  saving: boolean
  errorMessage?: string | null
  onSubmit: (values: DeckFormValues) => void
}

function DeckForm({
  formId,
  initialValues,
  previewCounts,
  saving,
  errorMessage,
  onSubmit,
}: DeckFormProps) {
  const { t } = useTranslation('decks')
  const { t: tc } = useTranslation('common')
  const form = useForm<DeckFormValues>({
    resolver: zodResolver(deckFormSchema),
    defaultValues: { ...DEFAULT_DECK_FORM, ...initialValues },
  })
  const { register, handleSubmit, control, setValue, formState } = form
  const values = useWatch({ control }) as DeckFormValues
  const fieldError = (key: keyof DeckFormValues) => {
    const message = formState.errors[key]?.message
    return message ? t(`form.errors.${message as 'nameRequired'}`) : undefined
  }

  const topicField = register('topic')
  const suggest = (topic: Topic | '') => {
    if (!topic) return
    const defaults = TOPIC_DEFAULTS[topic]
    setValue('cover', defaults.cover, { shouldDirty: true })
    setValue('color', defaults.color, { shouldDirty: true })
  }

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-5"
      aria-busy={saving || undefined}
    >
      {errorMessage ? (
        <Banner tone="danger" title={t('form.saveError')}>
          {errorMessage}
        </Banner>
      ) : null}

      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Field
            label={t('form.name')}
            error={fieldError('name')}
            counter={{ value: values.name.length, max: DECK_NAME_MAX }}
          >
            <Input
              {...register('name')}
              autoFocus
              autoComplete="off"
              placeholder={t('form.namePlaceholder')}
              disabled={saving}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('form.environment')} optional>
              <Select
                {...topicField}
                disabled={saving}
                onChange={(event) => {
                  void topicField.onChange(event)
                  suggest(event.target.value as Topic | '')
                }}
              >
                <option value="">{t('form.none')}</option>
                {TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {tc(`topics.${topic}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tc('levels.label')} optional>
              <Select {...register('level')} disabled={saving}>
                <option value="">{t('form.none')}</option>
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {tc(`levels.${level}.name`)} · {tc(`levels.${level}.cefr`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label={t('form.description')}
            optional
            error={fieldError('description')}
            counter={{ value: values.description.length, max: DECK_DESCRIPTION_MAX }}
          >
            <Textarea
              {...register('description')}
              minRows={2}
              maxRows={3}
              disabled={saving}
              placeholder={t('form.descriptionPlaceholder')}
            />
          </Field>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-1.5 sm:w-48">
          <span className="text-small font-semibold text-fg">{t('form.preview')}</span>
          <div aria-hidden inert className="pointer-events-none">
            <DeckTile
              name={values.name.trim() || t('form.previewName')}
              cover={values.cover}
              color={values.color}
              topic={values.topic || null}
              level={values.level || null}
              total={previewCounts?.total ?? 0}
              due={previewCounts?.due}
              newCount={previewCounts?.new}
              mastery={previewCounts?.mastery}
            />
          </div>
        </div>
      </div>

      <PickerGroup label={t('form.cover')}>
        {COVER_KEYS.map((cover) => (
          <CoverOption
            key={cover}
            cover={cover}
            color={values.color}
            label={tc(`covers.${cover}`)}
            checked={values.cover === cover}
            disabled={saving}
            onSelect={() => setValue('cover', cover, { shouldDirty: true })}
          />
        ))}
      </PickerGroup>

      <PickerGroup label={t('form.color')}>
        {DECK_COLORS.map((color) => (
          <ColorOption
            key={color}
            color={color}
            label={tc(`colors.${color}`)}
            checked={values.color === color}
            disabled={saving}
            onSelect={() => setValue('color', color, { shouldDirty: true })}
          />
        ))}
      </PickerGroup>
    </form>
  )
}

function PickerGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-small font-semibold text-fg">{label}</legend>
      <div role="radiogroup" aria-label={label} className="-m-1 flex flex-wrap gap-2 p-1">
        {children}
      </div>
    </fieldset>
  )
}

interface OptionProps {
  label: string
  checked: boolean
  disabled?: boolean
  onSelect: () => void
}

/** A cover on the current colour. Native radios: arrow keys move and select. */
function CoverOption({
  cover,
  color,
  label,
  checked,
  disabled,
  onSelect,
}: OptionProps & { cover: CoverKey; color: DeckColor }) {
  return (
    <label
      className={cn(
        'relative flex size-12 cursor-pointer items-center justify-center rounded-md border border-border transition-[border-color] duration-(--duration-quick) ease-standard',
        DECK_CLASSES[color].bg,
        'hover:border-border-hover has-checked:border-fg has-checked:shadow-[inset_0_0_0_1px_var(--color-fg)]',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name="cover"
        value={cover}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        aria-label={label}
        className="absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0"
      />
      <CoverArt cover={cover} size={36} />
    </label>
  )
}

function ColorOption({
  color,
  label,
  checked,
  disabled,
  onSelect,
}: OptionProps & { color: DeckColor }) {
  return (
    <label
      className={cn(
        'relative size-8 cursor-pointer rounded-full transition-shadow duration-(--duration-quick) ease-standard',
        DECK_CLASSES[color].fill,
        'has-checked:shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-fg)]',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name="color"
        value={color}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        aria-label={label}
        className="absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0"
      />
    </label>
  )
}
