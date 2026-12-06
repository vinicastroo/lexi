import * as RadixMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Kbd } from './Kbd'
import './motion.css'

export const Menu = RadixMenu.Root
export const MenuTrigger = RadixMenu.Trigger

export function MenuContent({ className, ...props }: ComponentProps<typeof RadixMenu.Content>) {
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content
        align="end"
        sideOffset={6}
        className={cn(
          'lexi-menu z-50 min-w-48 rounded-lg border border-border bg-surface p-1 shadow-float',
          className,
        )}
        {...props}
      />
    </RadixMenu.Portal>
  )
}

interface MenuItemProps extends Omit<ComponentProps<typeof RadixMenu.Item>, 'children'> {
  icon?: ReactNode
  danger?: boolean
  kbd?: string
  children: ReactNode
}

/** Borderless row: hover/keyboard highlight uses the tint, never a border. */
export function MenuItem({ icon, danger, kbd, className, children, ...props }: MenuItemProps) {
  return (
    <RadixMenu.Item
      className={cn(
        'flex h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-body outline-none select-none',
        'data-[disabled]:cursor-not-allowed data-[disabled]:text-fg-disabled data-[highlighted]:bg-tint-hover',
        danger ? 'text-danger-text' : 'text-fg',
        className,
      )}
      {...props}
    >
      {icon ? (
        <span aria-hidden className="flex shrink-0 text-fg-muted">
          {icon}
        </span>
      ) : null}
      <span className="flex-1 truncate">{children}</span>
      {kbd ? <Kbd>{kbd}</Kbd> : null}
    </RadixMenu.Item>
  )
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="my-1 h-px bg-divider" />
}
