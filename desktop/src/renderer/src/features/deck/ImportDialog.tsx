import { FileUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, Chip, Dialog, DialogContent, DialogPanel, Spinner } from '@/components/ui'
import type { ImportResult } from '@/lib/api-types'
import { useFormat } from '@/lib/use-format'

export type ImportState =
  | { phase: 'importing'; fileName: string; rows: number }
  | { phase: 'done'; fileName: string; result: ImportResult }
  | { phase: 'error'; fileName: string; message: string }

export interface ImportDialogProps {
  /** `null` closes the dialog. */
  state: ImportState | null
  onClose: () => void
  /** "Try another file" after an error. */
  onPickAnother: () => void
  /** Boards: draw only the panel. */
  asPanel?: boolean
}

/** 2.2 · Import CSV: progress while the file is read, then the result with the skipped lines. */
export function ImportDialog({
  state,
  onClose,
  onPickAnother,
  asPanel = false,
}: ImportDialogProps) {
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  if (!state) return null
  const importing = state.phase === 'importing'

  const title =
    state.phase === 'importing'
      ? t('import.titleImporting')
      : state.phase === 'done'
        ? t('import.titleDone')
        : t('import.titleError')

  const footer =
    state.phase === 'error' ? (
      <>
        <Button onClick={onClose}>{tc('buttons.close')}</Button>
        <Button variant="primary" onClick={onPickAnother}>
          {t('import.another')}
        </Button>
      </>
    ) : (
      <Button variant="primary" disabled={importing} onClick={onClose}>
        {tc('buttons.done')}
      </Button>
    )

  const body = <ImportBody state={state} />
  if (asPanel) {
    return (
      <DialogPanel title={title} footer={footer}>
        {body}
      </DialogPanel>
    )
  }
  return (
    <Dialog open onOpenChange={(open) => (!open && !importing ? onClose() : undefined)}>
      <DialogContent
        title={title}
        footer={footer}
        hideClose={importing}
        onEscapeKeyDown={(event) => importing && event.preventDefault()}
        onInteractOutside={(event) => importing && event.preventDefault()}
      >
        {body}
      </DialogContent>
    </Dialog>
  )
}

function ImportBody({ state }: { state: ImportState }) {
  const { t } = useTranslation('deck')
  const format = useFormat()

  if (state.phase === 'importing') {
    return (
      <div role="status" className="flex items-center gap-3 py-4 text-body text-fg">
        <Spinner size={20} />
        <div className="min-w-0">
          <p className="font-medium">{t('import.importing', { count: state.rows })}</p>
          <p className="truncate text-small text-fg-muted">{state.fileName}</p>
        </div>
      </div>
    )
  }
  if (state.phase === 'error') {
    return (
      <Banner tone="danger" title={t('import.errorTitle', { file: state.fileName })}>
        {state.message}
      </Banner>
    )
  }

  const { imported, skipped, errors } = state.result
  const duplicates = errors.filter((error) => error.reason === 'duplicate').length
  const invalid = errors.filter((error) => error.reason === 'invalid').length
  const unlisted = Math.max(0, skipped - errors.length)
  const summary = [
    imported > 0 ? t('import.imported', { count: imported }) : t('import.nothingImported'),
    duplicates > 0 ? t('import.skippedDuplicates', { count: duplicates }) : null,
    invalid > 0 ? t('import.skippedInvalid', { count: invalid }) : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-text"
        >
          <FileUp size={20} strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p role="status" className="text-body font-semibold text-fg">
            {summary}
          </p>
          <p className="truncate text-small text-fg-muted">{state.fileName}</p>
        </div>
      </div>
      {errors.length > 0 ? (
        <section aria-label={t('import.skippedList')} className="flex flex-col gap-2">
          <h3 className="text-small font-semibold text-fg">{t('import.skippedList')}</h3>
          <ul className="max-h-64 overflow-y-auto rounded-md border border-border">
            {errors.map((error) => (
              <li
                key={`${error.line}-${error.reason}`}
                className="flex items-center gap-3 border-b border-divider px-3 py-2 last:border-b-0"
              >
                <span className="w-16 shrink-0 text-small text-fg-muted tabular-nums">
                  {t('import.line', { line: format.number(error.line) })}
                </span>
                <Chip tone={error.reason === 'duplicate' ? 'neutral' : 'warn'}>
                  {t(`import.reason.${error.reason}`)}
                </Chip>
                <span className="min-w-0 flex-1 truncate text-small text-fg" title={error.message}>
                  {error.message}
                </span>
              </li>
            ))}
          </ul>
          {unlisted > 0 ? (
            <p className="text-small text-fg-muted">{t('import.unlisted', { count: unlisted })}</p>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
