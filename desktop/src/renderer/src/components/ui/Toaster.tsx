import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { Toaster as SonnerToaster } from 'sonner'
import { useTranslation } from 'react-i18next'

/** Bottom-right notifications styled with tokens (they float: shadow, not border-only). */
export function Toaster() {
  const { t } = useTranslation('common')
  return (
    <SonnerToaster
      position="bottom-right"
      visibleToasts={3}
      duration={4000}
      containerAriaLabel={t('a11y.notifications')}
      icons={{
        success: <CircleCheck size={18} strokeWidth={1.75} className="text-success-strong" />,
        error: <CircleAlert size={18} strokeWidth={1.75} className="text-danger-strong" />,
        info: <Info size={18} strokeWidth={1.75} className="text-info-strong" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-[356px] items-center gap-3 rounded-lg border border-border bg-surface p-3 pl-4 text-body text-fg shadow-float',
          title: 'font-medium',
          description: 'text-small text-fg-muted',
          icon: 'flex shrink-0',
          content: 'flex-1',
          actionButton:
            'h-8 shrink-0 cursor-pointer rounded-md px-3 text-small font-semibold text-fg hover:bg-tint-hover',
        },
      }}
    />
  )
}
