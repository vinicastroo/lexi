import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Banner } from './Banner'
import { Chip } from './Chip'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog, DialogContent, DialogPanel, DialogTrigger } from './Dialog'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { Kbd } from './Kbd'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from './Menu'
import { ProgressBar } from './ProgressBar'
import { ProgressRing } from './ProgressRing'
import { Skeleton } from './Skeleton'
import { Spinner } from './Spinner'
import { Toaster } from './Toaster'
import { toast } from './toast'

describe('Banner', () => {
  it('announces danger and warn as alerts, info and success politely', () => {
    const { rerender } = render(<Banner tone="danger">Couldn't save</Banner>)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save")
    rerender(<Banner tone="warn">Careful</Banner>)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    rerender(<Banner tone="info">FYI</Banner>)
    expect(screen.getByRole('status')).toHaveTextContent('FYI')
    rerender(<Banner tone="success">Saved</Banner>)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows a title and an action', () => {
    render(
      <Banner title="Title" action={<button>Retry</button>}>
        Body
      </Banner>,
    )
    expect(screen.getByText('Title')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})

describe('Chip, Kbd, Spinner, Skeleton', () => {
  it('Chip renders its tone and icon', () => {
    render(
      <Chip tone="success" icon={<svg data-testid="i" />}>
        34 due
      </Chip>,
    )
    expect(screen.getByText('34 due')).toHaveClass('bg-success-bg')
    expect(screen.getByTestId('i').parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('Kbd is a kbd element', () => {
    render(<Kbd>Space</Kbd>)
    expect(screen.getByText('Space').tagName).toBe('KBD')
  })

  it('Spinner is decorative unless announced', () => {
    const { rerender, container } = render(<Spinner />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
    rerender(<Spinner announce />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('Skeleton is hidden from assistive tech and static under reduced motion', () => {
    const { container } = render(<Skeleton className="h-4 w-10" />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstChild).toHaveClass('motion-reduce:animate-none')
  })
})

describe('ProgressBar and ProgressRing', () => {
  it('ProgressBar is a named progressbar clamped to its range', () => {
    const { rerender } = render(<ProgressBar value={0.4} label="Progress" />)
    const bar = screen.getByRole('progressbar', { name: 'Progress' })
    expect(bar).toHaveAttribute('aria-valuenow', '0.4')
    expect(bar.firstElementChild).toHaveStyle({ width: '40%' })
    rerender(<ProgressBar value={3} max={2} label="Progress" tone="grape" />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
    expect(screen.getByRole('progressbar').firstElementChild).toHaveStyle({ width: '100%' })
    expect(screen.getByRole('progressbar').firstElementChild).toHaveClass('bg-deck-grape-strong')
    rerender(<ProgressBar value={-1} max={0} label="Progress" />)
    expect(screen.getByRole('progressbar').firstElementChild).toHaveStyle({ width: '0%' })
  })

  it('ProgressRing exposes the value and shows its centre', () => {
    render(
      <ProgressRing value={12} max={30} label="Daily goal">
        <span>12</span>
      </ProgressRing>,
    )
    const ring = screen.getByRole('progressbar', { name: 'Daily goal' })
    expect(ring).toHaveAttribute('aria-valuenow', '12')
    expect(ring).toHaveAttribute('aria-valuemax', '30')
    expect(ring).toHaveTextContent('12')
  })

  it('ProgressRing turns green when complete', () => {
    const { container } = render(<ProgressRing value={30} max={30} label="Goal" />)
    expect(container.querySelectorAll('circle')[1]).toHaveClass('stroke-success-strong')
  })
})

describe('EmptyState and ErrorState', () => {
  it('EmptyState says what is empty and offers actions', () => {
    render(
      <EmptyState
        mascot="happy"
        title="No cards yet"
        description="Add one."
        actions={<button>Add card</button>}
      />,
    )
    expect(screen.getByRole('heading', { name: 'No cards yet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add card' })).toBeInTheDocument()
  })

  it('ErrorState is an alert with a working Try again', async () => {
    const onRetry = vi.fn()
    render(<ErrorState title="Couldn't load" description="Engine is away" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load")
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('ErrorState retry keeps its size while retrying and can be relabelled', () => {
    render(<ErrorState title="x" onRetry={() => {}} retrying retryLabel="Again" />)
    expect(screen.getByRole('button', { name: 'Again' })).toHaveAttribute('aria-busy', 'true')
  })

  it('ErrorState without onRetry has no button', () => {
    render(<ErrorState title="x" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Dialog', () => {
  function Host({ onClose }: { onClose?: () => void }) {
    const [open, setOpen] = useState(false)
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) onClose?.()
        }}
      >
        <DialogTrigger asChild>
          <button>Open</button>
        </DialogTrigger>
        <DialogContent title="New deck" description="Name it." footer={<button>Create</button>}>
          <input aria-label="Name" />
        </DialogContent>
      </Dialog>
    )
  }

  it('opens as a dialog named by its title and described, then closes with Escape and returns focus', async () => {
    const onClose = vi.fn()
    render(<Host onClose={onClose} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deck' })
    expect(dialog).toHaveAccessibleDescription('Name it.')
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onClose).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })

  it('has a labelled close button', async () => {
    render(<Host />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('DialogPanel renders statically with a title, body and footer', () => {
    render(
      <DialogPanel title="Static" description="d" footer={<button>OK</button>} size="lg">
        body
      </DialogPanel>,
    )
    expect(screen.getByRole('heading', { name: 'Static' })).toBeInTheDocument()
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  it('keeps the title for screen readers when hidden', () => {
    render(<DialogPanel title="Hidden" hideTitle />)
    expect(screen.getByRole('heading', { name: 'Hidden' }).closest('.sr-only')).not.toBeNull()
  })
})

describe('ConfirmDialog', () => {
  it('confirms and cancels', async () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete this deck?"
        description="It has 118 cards."
        confirmLabel="Delete deck"
        danger
        onConfirm={onConfirm}
      />,
    )
    const user = userEvent.setup()
    expect(await screen.findByRole('dialog', { name: 'Delete this deck?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete deck' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('focuses Cancel first, never the destructive action', async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Sure?"
        confirmLabel="Delete"
        danger
        onConfirm={() => {}}
      />,
    )
    await screen.findByRole('dialog')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('shows loading on the confirm button and refuses to close meanwhile', async () => {
    const onOpenChange = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Sure?"
        confirmLabel="Delete"
        loading
        onConfirm={() => {}}
      />,
    )
    expect(await screen.findByRole('button', { name: 'Delete' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    await userEvent.setup().keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('uses a custom cancel label', async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="T"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {}}
      />,
    )
    expect(await screen.findByRole('button', { name: 'Keep editing' })).toBeInTheDocument()
  })
})

describe('Menu', () => {
  it('opens from the keyboard, runs an item and closes', async () => {
    const onExport = vi.fn()
    render(
      <Menu>
        <MenuTrigger asChild>
          <button>More</button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={onExport} kbd="E" icon={<svg />}>
            Export CSV
          </MenuItem>
          <MenuSeparator />
          <MenuItem danger>Delete deck</MenuItem>
        </MenuContent>
      </Menu>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    expect(screen.getAllByRole('menuitem')).toHaveLength(2)
    await user.click(screen.getByRole('menuitem', { name: /Export CSV/ }))
    expect(onExport).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })
})

describe('toast', () => {
  it('shows a message, with an Undo action that runs', async () => {
    const onUndo = vi.fn()
    render(<Toaster />)
    toast.success('Card deleted', { action: { label: 'Undo', onClick: onUndo } })
    expect(await screen.findByText('Card deleted')).toBeInTheDocument()
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it('has error and info variants and can dismiss', async () => {
    render(<Toaster />)
    toast.error("Couldn't save your answer.")
    toast.info('FYI')
    expect(await screen.findByText("Couldn't save your answer.")).toBeInTheDocument()
    expect(await screen.findByText('FYI')).toBeInTheDocument()
    toast.dismiss()
    await waitFor(() => expect(screen.queryByText('FYI')).not.toBeInTheDocument())
  })
})
