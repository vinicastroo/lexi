import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'

interface SpinnerProps {
  /** Pixel size; the ring is always 2px thick. */
  size?: number
  /** Announce it as a status. Off when a parent already says "loading" (buttons). */
  announce?: boolean
  className?: string
}

export function Spinner({ size = 16, announce = false, className }: SpinnerProps) {
  const { t } = useTranslation('common')
  return (
    <span
      role={announce ? 'status' : undefined}
      aria-label={announce ? t('status.loading') : undefined}
      aria-hidden={announce ? undefined : true}
      className={cn(
        'inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none',
        className,
      )}
      style={{ width: size, height: size }}
    />
  )
}
