import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import { Dialog, DialogContent } from './Dialog'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** Destructive action: the confirm button turns red. */
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
}

/** "Are you sure?" for deleting and discarding. Cancel is focused first, never the destructive action. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger,
  loading,
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation('common')
  return (
    <Dialog open={open} onOpenChange={(next) => (loading ? undefined : onOpenChange(next))}>
      <DialogContent
        title={title}
        description={description}
        hideClose
        footer={
          <>
            <Button
              variant="secondary"
              autoFocus
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              {cancelLabel ?? t('buttons.cancel')}
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </>
        }
      />
    </Dialog>
  )
}
