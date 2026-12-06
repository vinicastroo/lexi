import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import './motion.css'

export type DialogSize = 'md' | 'lg'

const WIDTH: Record<DialogSize, string> = {
  md: 'max-w-(--layout-dialog)',
  lg: 'max-w-(--layout-dialog-wide)',
}

export interface DialogPanelProps {
  title: string
  description?: ReactNode
  size?: DialogSize
  /** Buttons row, right aligned. One primary at most. */
  footer?: ReactNode
  /** Hide the visible title (it stays for screen readers). */
  hideTitle?: boolean
  children?: ReactNode
  className?: string
  /** Element types for title and description (Radix ones inside a real dialog). */
  TitleComponent?: ComponentType<{ className?: string; children?: ReactNode }>
  DescriptionComponent?: ComponentType<{ className?: string; children?: ReactNode }>
  closeButton?: ReactNode
}

const DefaultTitle = (props: { className?: string; children?: ReactNode }) => <h2 {...props} />
const DefaultDescription = (props: { className?: string; children?: ReactNode }) => <p {...props} />

/** The dialog's visual, without portal or overlay: used by DialogContent and by state boards. */
export function DialogPanel({
  title,
  description,
  size = 'md',
  footer,
  hideTitle,
  children,
  className,
  TitleComponent = DefaultTitle,
  DescriptionComponent = DefaultDescription,
  closeButton,
}: DialogPanelProps) {
  return (
    <div
      className={cn(
        'relative flex max-h-[calc(100vh-64px)] w-full flex-col rounded-xl border border-border bg-surface p-6 shadow-float-strong',
        WIDTH[size],
        className,
      )}
    >
      <div className={cn('flex items-start justify-between gap-4', hideTitle && 'sr-only')}>
        <div className="min-w-0">
          <TitleComponent className="text-title font-semibold text-fg">{title}</TitleComponent>
          {description ? (
            <DescriptionComponent className="mt-1 text-body text-fg-muted">
              {description}
            </DescriptionComponent>
          ) : null}
        </div>
        {closeButton}
      </div>
      {children ? <div className="mt-5 min-h-0 flex-1 overflow-y-auto">{children}</div> : null}
      {footer ? (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{footer}</div>
      ) : null}
    </div>
  )
}

export const Dialog = RadixDialog.Root
export const DialogTrigger = RadixDialog.Trigger
export const DialogClose = RadixDialog.Close

export type DialogContentProps = Omit<
  DialogPanelProps,
  'TitleComponent' | 'DescriptionComponent' | 'closeButton'
> & {
  /** Called before closing from Esc or the overlay; call `event.preventDefault()` to keep it open. */
  onInteractOutside?: (event: Event) => void
  onEscapeKeyDown?: (event: KeyboardEvent) => void
  /** Hide the corner close button (confirm dialogs). */
  hideClose?: boolean
}

/** Radix dialog: focus trap, Esc, overlay, title and description wiring. Opens in 250 ms, closes in 150 ms. */
export function DialogContent({
  onInteractOutside,
  onEscapeKeyDown,
  hideClose,
  description,
  ...panel
}: DialogContentProps) {
  const { t } = useTranslation('common')
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="lexi-overlay" />
      <RadixDialog.Content
        className="lexi-dialog flex justify-center outline-none"
        {...(description ? {} : { 'aria-describedby': undefined })}
        onInteractOutside={onInteractOutside}
        onEscapeKeyDown={onEscapeKeyDown}
      >
        <DialogPanel
          {...panel}
          description={description}
          TitleComponent={RadixDialog.Title}
          DescriptionComponent={RadixDialog.Description}
          closeButton={
            hideClose ? null : (
              <RadixDialog.Close asChild>
                {/* No tooltip here: it opens on the auto-focus and would swallow the first Esc. */}
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('buttons.close')}
                  className="-mt-1 -mr-2 size-8 shrink-0 px-0"
                >
                  <X size={18} strokeWidth={1.75} aria-hidden />
                </Button>
              </RadixDialog.Close>
            )
          }
        />
      </RadixDialog.Content>
    </RadixDialog.Portal>
  )
}
