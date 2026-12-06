import { useTranslation } from 'react-i18next'
import { Button, ConfirmDialog, DialogPanel } from '@/components/ui'

export interface DeleteDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deckName: string
  cardCount: number
  loading?: boolean
  onConfirm: () => void
  /** Boards: draw only the panel. */
  asPanel?: boolean
}

/** Delete deck: says how many cards go with it, and that there is no undo. */
export function DeleteDeckDialog({
  open,
  onOpenChange,
  deckName,
  cardCount,
  loading,
  onConfirm,
  asPanel = false,
}: DeleteDeckDialogProps) {
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  const title = t('delete.title', { name: deckName })
  const description = t('delete.description', { count: cardCount })
  if (asPanel) {
    return (
      <DialogPanel
        title={title}
        description={description}
        footer={
          <>
            <Button onClick={() => onOpenChange(false)}>{tc('buttons.cancel')}</Button>
            <Button variant="danger" onClick={onConfirm}>
              {t('delete.confirm')}
            </Button>
          </>
        }
      />
    )
  }
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      confirmLabel={t('delete.confirm')}
      danger
      loading={loading}
      onConfirm={onConfirm}
    />
  )
}
