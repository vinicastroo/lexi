import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DeckFormDialog, type DeckFormDialogProps } from './DeckFormDialog'

function setup(overrides: Partial<DeckFormDialogProps> = {}) {
  const onSubmit = vi.fn()
  const onOpenChange = vi.fn()
  renderWithProviders(
    <DeckFormDialog
      open
      mode="create"
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      {...overrides}
    />,
  )
  return { onSubmit, onOpenChange }
}

describe('DeckFormDialog', () => {
  it('requires a name', async () => {
    const { onSubmit } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    expect(await screen.findByText('Give your deck a name')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('rejects names over 80 characters', async () => {
    const { onSubmit } = setup()
    await userEvent.click(screen.getByLabelText('Name'))
    await userEvent.paste('x'.repeat(81))
    await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    expect(await screen.findByText('Keep the name under 80 characters')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('picking an environment suggests its cover and colour, which can still be changed', async () => {
    const { onSubmit } = setup()
    await userEvent.type(screen.getByLabelText('Name'), 'Standups')
    await userEvent.selectOptions(screen.getByLabelText(/Environment/), 'travel')
    expect(screen.getByRole('radio', { name: 'Suitcase' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Tangerine' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Headphones' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Rose' }))
    await userEvent.selectOptions(screen.getByLabelText(/^Level/), 'basic')
    await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      name: 'Standups',
      topic: 'travel',
      level: 'basic',
      cover: 'music',
      color: 'rose',
    })
  })

  it('previews the tile live', async () => {
    setup()
    expect(screen.getAllByText('Your deck name').length).toBeGreaterThan(0)
    await userEvent.type(screen.getByLabelText('Name'), 'My words')
    expect(screen.getAllByText('My words').length).toBeGreaterThan(0)
  })

  it('shows a save error in a banner and keeps the values', () => {
    setup({ errorMessage: 'Couldn’t reach Lexi’s engine.', initialValues: { name: 'Keep me' } })
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t reach Lexi’s engine.')
    expect(screen.getByLabelText('Name')).toHaveValue('Keep me')
  })

  it('saving disables the fields and the Create button keeps its place', () => {
    setup({ saving: true, initialValues: { name: 'x' } })
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Create deck' })).toHaveAttribute('aria-busy', 'true')
  })

  it('edit mode says Save and Cancel closes', async () => {
    const { onOpenChange } = setup({ mode: 'edit', initialValues: { name: 'Old' } })
    expect(screen.getByRole('heading', { name: 'Edit deck' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
