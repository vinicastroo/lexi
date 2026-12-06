import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { setLanguage } from '@/i18n'
import { boardDecks, thirtyCards, twelveCards } from './fixtures'
import { defaultSelection } from './generate'
import { GenerateView, type GenerateViewProps } from './GenerateView'

const noop = () => undefined

function view(props: Partial<GenerateViewProps> = {}) {
  return (
    <GenerateView
      frame="panel"
      phase="form"
      values={{ text: 'job interviews', deckId: 1, count: '20', level: 'intermediate' }}
      onChange={noop}
      decks={{ status: 'ready', items: boardDecks }}
      onGenerate={noop}
      onClose={noop}
      onOpenSettings={noop}
      onStop={noop}
      {...props}
    />
  )
}

describe('GenerateView', () => {
  it('form: reports edits through onChange', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(view({ onChange }))
    await user.click(screen.getByRole('radio', { name: 'Advanced' }))
    expect(onChange).toHaveBeenCalledWith({ level: 'advanced' })
    await user.selectOptions(screen.getByRole('combobox'), '3')
    expect(onChange).toHaveBeenCalledWith({ deckId: 3 })
    await user.type(screen.getByRole('textbox', { name: /Number of cards/ }), '5')
    expect(onChange).toHaveBeenCalledWith({ count: '205' })
  })

  it('form: the decks select shows its own loading and error states', () => {
    const { rerender } = render(view({ decks: { status: 'loading', items: [] } }))
    expect(screen.getByRole('combobox')).toBeDisabled()
    expect(screen.getByText('Loading decks…')).toBeInTheDocument()
    rerender(view({ decks: { status: 'error', items: [] } }))
    expect(screen.getByText("Couldn't load your decks.")).toBeInTheDocument()
  })

  it('generating: names the count, offers Cancel, and says when it is slow', async () => {
    const onStop = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(view({ phase: 'generating', onStop }))
    expect(screen.getByRole('status')).toHaveTextContent('Writing 20 cards…')
    expect(screen.queryByText(/Still writing/)).not.toBeInTheDocument()
    rerender(view({ phase: 'generating', slow: true, onStop }))
    expect(screen.getByRole('status')).toHaveTextContent('Still writing…')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onStop).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: /Generate/ })).not.toBeInTheDocument()
  })

  it('result: 30 cards, rows show front · meaning · example and the tag', async () => {
    const onToggle = vi.fn()
    const user = userEvent.setup()
    render(
      view({
        phase: 'result',
        result: { cards: thirtyCards, requested: 30 },
        selected: defaultSelection(thirtyCards),
        onToggle,
      }),
    )
    const list = screen.getByRole('list', { name: 'Generated cards' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(30)
    expect(within(list).getAllByText('Already in deck').length).toBeGreaterThan(3)
    expect(
      within(list).getAllByText('Can I bring up the budget before we wrap up?')[0],
    ).toBeVisible()
    await user.click(within(list).getAllByRole('checkbox')[0]!)
    expect(onToggle).toHaveBeenCalledWith(0)
  })

  it('result: fewer than asked, adding disables everything', () => {
    render(
      view({
        phase: 'result',
        result: { cards: twelveCards, requested: 20 },
        selected: defaultSelection(twelveCards),
        adding: true,
      }),
    )
    expect(screen.getByText('Got 12 of 20 cards')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Add 11 cards/ })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
    for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled()
  })

  it('speaks Portuguese', async () => {
    await act(async () => setLanguage('pt-BR'))
    render(view({ noApiKey: true }))
    expect(screen.getByText('Gerar com IA')).toBeInTheDocument()
    expect(
      screen.getByText('Adicione sua chave da API do Claude para gerar cards'),
    ).toBeInTheDocument()
  })
})
