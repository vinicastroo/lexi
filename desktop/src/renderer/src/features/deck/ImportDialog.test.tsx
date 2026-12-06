import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { DeleteDeckDialog } from './DeleteDeckDialog'
import { ImportDialog, type ImportState } from './ImportDialog'

const noop = () => undefined
const render = (
  state: ImportState | null,
  extra: { onClose?: () => void; onPickAnother?: () => void } = {},
) =>
  renderWithProviders(
    <ImportDialog
      state={state}
      onClose={extra.onClose ?? noop}
      onPickAnother={extra.onPickAnother ?? noop}
    />,
  )

describe('ImportDialog', () => {
  it('renders nothing without a state', () => {
    render(null)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('importing: progress with the number of cards, and Done is disabled', () => {
    render({ phase: 'importing', fileName: 'a.csv', rows: 120 })
    expect(screen.getByText('Importing 120 cards…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled()
  })

  it('result: imported and skipped counts with every skipped line and its reason', async () => {
    const onClose = vi.fn()
    render(
      {
        phase: 'done',
        fileName: 'phrasal.csv',
        result: {
          imported: 118,
          skipped: 3,
          errors: [
            { line: 14, message: 'Duplicate: bring up', reason: 'duplicate' },
            { line: 87, message: 'Missing meaning', reason: 'invalid' },
          ],
        },
      },
      { onClose },
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'Imported 118 · skipped 1 duplicate · skipped 1 invalid line',
    )
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]!).getByText('Line 14')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('Duplicate')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Invalid')).toBeInTheDocument()
    expect(screen.getByText('And 1 more skipped line not listed.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('result without skipped lines has no list; nothing imported says so', () => {
    render({ phase: 'done', fileName: 'x.csv', result: { imported: 0, skipped: 0, errors: [] } })
    expect(screen.getByRole('status')).toHaveTextContent('Nothing imported')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('error: message and a way to pick another file', async () => {
    const onPickAnother = vi.fn()
    render(
      { phase: 'error', fileName: 'bad.csv', message: 'Couldn’t read that CSV file.' },
      { onPickAnother },
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t read that CSV file.')
    await userEvent.click(screen.getByRole('button', { name: 'Try another file' }))
    expect(onPickAnother).toHaveBeenCalled()
  })
})

describe('DeleteDeckDialog', () => {
  it('says how many cards go and that there is no undo', async () => {
    const onConfirm = vi.fn()
    renderWithProviders(
      <DeleteDeckDialog
        open
        onOpenChange={noop}
        deckName="Work"
        cardCount={1234}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByRole('dialog', { name: 'Delete “Work”?' })).toHaveTextContent(
      "This deletes the deck and its 1,234 cards for good. This can't be undone.",
    )
    await userEvent.click(screen.getByRole('button', { name: 'Delete deck' }))
    expect(onConfirm).toHaveBeenCalled()
  })
})
