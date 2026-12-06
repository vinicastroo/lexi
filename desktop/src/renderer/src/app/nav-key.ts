import type { NavKey } from '@/components/domain'

/** Which nav item a path belongs to. */
export function navKeyFor(pathname: string): NavKey | undefined {
  if (pathname === '/') return 'today'
  const first = pathname.split('/')[1]
  return (['decks', 'library', 'stats', 'settings'] as const).find((key) => key === first)
}
