import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type BannerTone = 'info' | 'success' | 'warn' | 'danger'

const TONES: Record<BannerTone, { box: string; Icon: typeof Info }> = {
  info: { box: 'bg-info-bg text-info-text', Icon: Info },
  success: { box: 'bg-success-bg text-success-text', Icon: CircleCheck },
  warn: { box: 'bg-warn-bg text-warn-text', Icon: TriangleAlert },
  danger: { box: 'bg-danger-bg text-danger-text', Icon: CircleAlert },
}

export interface BannerProps {
  tone?: BannerTone
  title?: string
  children?: ReactNode
  /** A button or link on the right. */
  action?: ReactNode
  className?: string
}

/** A message inside a dialog or panel (couldn't save, duplicate warning, no API key). */
export function Banner({ tone = 'info', title, children, action, className }: BannerProps) {
  const { box, Icon } = TONES[tone]
  return (
    <div
      role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-md px-4 py-3 text-body', box, className)}
    >
      <Icon aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
