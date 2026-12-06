import {
  CalendarCheck,
  ChartColumn,
  Layers,
  Library,
  Settings,
  type LucideIcon,
} from 'lucide-react'

export type NavKey = 'today' | 'decks' | 'library' | 'stats' | 'settings'

export const NAV_ITEMS: readonly { key: NavKey; to: string; Icon: LucideIcon }[] = [
  { key: 'today', to: '/', Icon: CalendarCheck },
  { key: 'decks', to: '/decks', Icon: Layers },
  { key: 'library', to: '/library', Icon: Library },
  { key: 'stats', to: '/stats', Icon: ChartColumn },
  { key: 'settings', to: '/settings', Icon: Settings },
]
