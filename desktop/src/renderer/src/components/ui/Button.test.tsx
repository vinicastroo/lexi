import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { IconButton } from './IconButton'

describe('Button', () => {
  it('is a button with its label, type "button" by default', () => {
    render(<Button>Add card</Button>)
    expect(screen.getByRole('button', { name: 'Add card' })).toHaveAttribute('type', 'button')
  })

  it('calls onClick and can submit forms', async () => {
    const onClick = vi.fn()
    const onSubmit = vi.fn((e) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Button onClick={onClick} type="submit">
          Save
        </Button>
      </form>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('activates from the keyboard', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Go</Button>)
    const user = userEvent.setup()
    await user.tab()
    expect(screen.getByRole('button')).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('does not fire when disabled', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    )
    await userEvent.setup().click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('loading is aria-busy, ignores clicks and keeps the label for assistive tech', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toBeEnabled()
    await userEvent.setup().click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('a regular button is not busy', () => {
    render(<Button>Save</Button>)
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy')
  })

  it('exposes the selected state as aria-pressed', () => {
    const { rerender } = render(<Button selected>Filter</Button>)
    expect(screen.getByRole('button', { name: 'Filter', pressed: true })).toBeInTheDocument()
    rerender(<Button selected={false}>Filter</Button>)
    expect(screen.getByRole('button', { name: 'Filter', pressed: false })).toBeInTheDocument()
  })

  it('shows an icon and a key hint', () => {
    render(
      <Button icon={<svg data-testid="icon" />} kbd="Space" variant="primary">
        Show answer
      </Button>,
    )
    expect(screen.getByTestId('icon')).toBeInTheDocument()
    expect(screen.getByText('Space').tagName).toBe('KBD')
  })

  it.each(['primary', 'secondary', 'ghost', 'danger'] as const)(
    'renders the %s variant in every size',
    (variant) => {
      for (const size of ['sm', 'md', 'lg'] as const) {
        const { unmount } = render(
          <Button variant={variant} size={size}>
            {variant}
          </Button>,
        )
        expect(screen.getByRole('button', { name: variant })).toBeInTheDocument()
        unmount()
      }
    },
  )

  it('merges a custom className over the defaults', () => {
    render(<Button className="h-14">Tall</Button>)
    expect(screen.getByRole('button')).toHaveClass('h-14')
    expect(screen.getByRole('button')).not.toHaveClass('h-10')
  })
})

describe('IconButton', () => {
  it('is named by its label', () => {
    render(
      <IconButton label="Listen">
        <svg />
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument()
  })

  it('shows the label as a tooltip on keyboard focus', async () => {
    render(
      <IconButton label="Listen">
        <svg />
      </IconButton>,
    )
    await userEvent.setup().tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Listen')
  })

  it('handles clicks, disabled and loading like a Button', async () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <IconButton label="Play" onClick={onClick}>
        <svg />
      </IconButton>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Play' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(
      <IconButton label="Play" disabled>
        <svg />
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
    rerender(
      <IconButton label="Play" loading>
        <svg />
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Play' })).toHaveAttribute('aria-busy', 'true')
  })
})
