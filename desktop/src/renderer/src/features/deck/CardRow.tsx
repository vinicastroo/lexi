import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Chip, IconButton, Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui'
import type { CardOut } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { FOCUS_RING } from '@/components/ui/force'
import { useFormat } from '@/lib/use-format'
import { cardChip } from './card-state'

/** The columns of the card list: front, meaning, next review, state (the row menu sits outside). */
export const CARD_COLUMNS = 'grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_88px_88px]'

export interface CardRowProps {
  card: CardOut
  now?: Date
  onOpen: (cardId: number) => void
  onDelete: (cardId: number) => void
}

/** One card: the whole row opens the editor; the menu has Edit and Delete. */
export function CardRow({ card, now, onOpen, onDelete }: CardRowProps) {
  const { t } = useTranslation('deck')
  const { t: tc } = useTranslation('common')
  const format = useFormat()
  const chip = cardChip(card)
  const reference = now ?? new Date()
  const due = new Date(card.due)
  const nextReview =
    card.state === 'new'
      ? tc('status.new')
      : due.getTime() <= reference.getTime()
        ? t('row.dueNow')
        : format.relative(due, reference)

  return (
    <li className="group flex items-center rounded-md transition-colors duration-(--duration-quick) ease-standard hover:bg-tint-hover-soft">
      <button
        type="button"
        onClick={() => onOpen(card.id)}
        aria-label={t('row.open', { front: card.front })}
        className={cn(
          'grid min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-md px-3 py-2.5 text-left',
          CARD_COLUMNS,
          FOCUS_RING,
          'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus',
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-baseline gap-2">
            <span lang="en" className="min-w-0 truncate text-body font-semibold text-fg">
              {card.front}
            </span>
            {card.phonetic ? (
              <span className="shrink-0 text-caption text-fg-muted">{card.phonetic}</span>
            ) : null}
          </span>
          {card.example ? (
            <span lang="en" className="truncate text-small text-fg-muted">
              {card.example}
            </span>
          ) : null}
        </span>
        <span className="line-clamp-2 text-body [overflow-wrap:anywhere] text-fg">{card.back}</span>
        <span
          className={cn(
            'text-small tabular-nums',
            card.state === 'new' ? 'font-medium text-info-text' : 'text-fg-muted',
          )}
        >
          {nextReview}
        </span>
        <span>
          <Chip tone={chip.tone}>{tc(`cardStates.${chip.key}`)}</Chip>
        </span>
      </button>
      <Menu>
        <MenuTrigger asChild>
          <IconButton
            label={t('row.actions', { front: card.front })}
            size="sm"
            className="mr-1 shrink-0"
          >
            <MoreHorizontal aria-hidden size={18} strokeWidth={1.75} />
          </IconButton>
        </MenuTrigger>
        <MenuContent>
          <MenuItem
            icon={<Pencil aria-hidden size={16} strokeWidth={1.75} />}
            onSelect={() => onOpen(card.id)}
          >
            {tc('buttons.edit')}
          </MenuItem>
          <MenuItem
            danger
            icon={<Trash2 aria-hidden size={16} strokeWidth={1.75} />}
            onSelect={() => onDelete(card.id)}
          >
            {tc('buttons.delete')}
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  )
}
