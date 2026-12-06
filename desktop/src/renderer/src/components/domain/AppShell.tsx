import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Mascot } from './Mascot'
import { StreakChip } from './StreakChip'

import { NAV_ITEMS, type NavKey } from './nav'

export interface AppShellProps {
  /** The selected nav item. */
  active?: NavKey
  streak?: { days: number; studiedToday: boolean } | null
  version?: string
  children?: ReactNode
  className?: string
}

/** Sidebar (240) with the logo, navigation, streak and version, and the scrolling content area. */
export function AppShell({ active, streak, version, children, className }: AppShellProps) {
  const { t } = useTranslation('app')
  const { t: tc } = useTranslation('common')
  return (
    <div className={cn('flex h-full min-h-0 bg-bg', className)}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-float"
      >
        {tc('a11y.skipToContent')}
      </a>
      <aside className="flex w-(--layout-sidebar) shrink-0 flex-col gap-6 border-r border-border px-3 py-5">
        <div className="flex items-center gap-2.5 px-3">
          <Mascot expression="happy" size={32} />
          <span className="font-display text-title font-bold text-fg">{t('name')}</span>
        </div>
        <nav aria-label={t('shell.mainNav')} className="flex flex-col gap-0.5">
          {NAV_ITEMS.map(({ key, to, Icon }) => {
            const selected = key === active
            return (
              <Link
                key={key}
                to={to}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'flex h-9 items-center gap-3 rounded-md px-3 text-body font-medium transition-colors duration-(--duration-quick) ease-standard',
                  selected
                    ? 'bg-tint-selected text-fg'
                    : 'text-fg-muted hover:bg-tint-hover hover:text-fg active:bg-tint-pressed active:text-fg',
                )}
              >
                <Icon
                  aria-hidden
                  size={18}
                  strokeWidth={1.75}
                  className={selected ? 'text-accent' : undefined}
                />
                {t(`shell.nav.${key}`)}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto flex flex-col items-start gap-3 px-3">
          {streak ? <StreakChip days={streak.days} studiedToday={streak.studiedToday} /> : null}
          {version ? (
            <span className="text-caption text-fg-muted">{t('shell.version', { version })}</span>
          ) : null}
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-(--layout-content) px-8 py-8">{children}</div>
      </main>
    </div>
  )
}
