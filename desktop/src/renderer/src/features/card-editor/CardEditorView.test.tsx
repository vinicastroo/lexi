import { zodResolver } from '@hookform/resolvers/zod'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { setLanguage } from '@/i18n'
import { CardEditorView, type CardEditorViewProps } from './CardEditorView'
import { filledValues, longValues, lookupResult, newValues, storedCard } from './fixtures'
import { cardFormSchema, type CardFormValues } from './schema'

const noop = () => undefined

function Harness({
  values = newValues,
  validate,
  ...props
}: Partial<Omit<CardEditorViewProps, 'form'>> & { values?: CardFormValues; validate?: boolean }) {
  const form = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: values,
  })
  useEffect(() => {
    if (validate) void form.trigger()
  }, [form, validate])
  return (
    <CardEditorView
      form={form}
      mode="new"
      frame="panel"
      lookup={{ status: 'idle' }}
      onLookup={noop}
      onPickDefinition={noop}
      onDismissLookup={noop}
      onListen={noop}
      onSave={noop}
      onSaveAndAdd={noop}
      onCancel={noop}
      {...props}
    />
  )
}

describe('CardEditorView', () => {
  it('new: optional fields say so, required ones do not', () => {
    render(<Harness />)
    expect(screen.getByText('New card')).toBeInTheDocument()
    for (const label of ['Example sentence', 'Phonetic (IPA)', 'Notes']) {
      expect(screen.getByText(label).parentElement).toHaveTextContent('(optional)')
    }
    expect(screen.getByText('Front').parentElement).not.toHaveTextContent('optional')
    expect(screen.getByText('Meaning').parentElement).not.toHaveTextContent('optional')
    expect(screen.getByRole('button', { name: /Save and add another/ })).toHaveTextContent(
      'Ctrl+Enter',
    )
  })

  it('writes the phonetic in the phonetic font', () => {
    render(<Harness values={filledValues} />)
    expect(screen.getByRole('textbox', { name: /Phonetic/ })).toHaveClass('font-phonetic')
  })

  it('validation: required fields show the error under the field', async () => {
    render(<Harness validate />)
    expect(await screen.findByText('Add the English word or phrase.')).toBeInTheDocument()
    expect(screen.getByText('Add the meaning in Portuguese.')).toBeInTheDocument()
  })

  it('validation: too long text names the limit', async () => {
    render(<Harness validate values={{ ...newValues, front: 'x'.repeat(501), back: 'ok' }} />)
    expect(await screen.findByText('Too long. The limit is 500 characters.')).toBeInTheDocument()
  })

  it('very long text: counters appear near the limits', () => {
    render(<Harness values={longValues} />)
    expect(screen.getByText('430 / 500')).toBeInTheDocument()
    expect(screen.getByText('959 / 1000')).toBeInTheDocument()
    expect(screen.queryByText(/\/ 2000/)).not.toBeInTheDocument()
  })

  it('edit: shows the schedule, Reset progress and Delete, calling back', async () => {
    const onReset = vi.fn()
    const onDelete = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        values={filledValues}
        mode="edit"
        card={storedCard}
        onReset={onReset}
        onDelete={onDelete}
      />,
    )
    expect(screen.getByText('Edit card')).toBeInTheDocument()
    expect(screen.getByText('Next review in 4 days · reviewed 6 times')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    await user.click(screen.getByRole('button', { name: 'Delete card' }))
    expect(onReset).toHaveBeenCalledOnce()
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('edit: a card due in hours says so; singular for one review', () => {
    const due = new Date(Date.now() + 3 * 3_600_000 + 60_000).toISOString()
    render(<Harness mode="edit" card={{ ...storedCard, due, reps: 1 }} />)
    expect(screen.getByText('Next review in 3h · reviewed 1 time')).toBeInTheDocument()
  })

  it('edit loading and error', async () => {
    const onRetryLoad = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<Harness mode="edit" loadStatus="loading" />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    rerender(<Harness mode="edit" loadStatus="error" onRetryLoad={onRetryLoad} />)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetryLoad).toHaveBeenCalledOnce()
  })

  it('duplicate: a warning that does not disable saving', () => {
    render(<Harness values={filledValues} duplicateFront="bring up" />)
    expect(screen.getByText('This deck already has “bring up”')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('saving: the pressed button keeps its place and the other is disabled', () => {
    render(<Harness values={filledValues} submitting="saveAndAdd" />)
    expect(screen.getByRole('button', { name: /Save and add another/ })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it("couldn't save: the banner names the reason", () => {
    render(<Harness values={filledValues} saveError="You're offline. This needs the internet." />)
    const banner = screen.getByRole('alert')
    expect(within(banner).getByText("Couldn't save this card")).toBeInTheDocument()
    expect(banner).toHaveTextContent("You're offline. This needs the internet.")
  })

  it('look up: result lists meanings by part of speech, marks the picked example', async () => {
    const onPick = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        values={{
          ...newValues,
          front: 'bring up',
          example: 'They brought up three children in a small flat.',
        }}
        lookup={{ status: 'result', result: lookupResult }}
        onPickDefinition={onPick}
      />,
    )
    expect(screen.getByText('Suggested meaning: criar; mencionar')).toBeInTheDocument()
    const picked = screen.getByRole('button', { name: /To raise and care for a child/ })
    expect(picked).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /To raise a subject/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await user.click(screen.getByRole('button', { name: /To raise a subject/ }))
    expect(onPick).toHaveBeenCalledWith(lookupResult.meanings[0]?.definitions[0])
  })

  it('look up: hint when the dictionary has no translation, and meanings without definitions are skipped', () => {
    render(
      <Harness
        values={{ ...newValues, front: 'x' }}
        lookup={{
          status: 'result',
          result: {
            ...lookupResult,
            translation: null,
            meanings: [{ part_of_speech: 'adjective', definitions: [] }, ...lookupResult.meanings],
          },
        }}
      />,
    )
    expect(screen.getByText('Pick one to use it as the example.')).toBeInTheDocument()
    expect(screen.queryByText('adjective')).not.toBeInTheDocument()
  })

  it('look up: loading puts the spinner in the button', () => {
    render(<Harness values={{ ...newValues, front: 'x' }} lookup={{ status: 'loading' }} />)
    expect(screen.getByRole('button', { name: /Look up/ })).toHaveAttribute('aria-busy', 'true')
  })

  it.each([
    ['not_found', 'No entry for “gonna”. Fill it in yourself.'],
    ['offline', "You're offline. Look up needs the internet."],
    ['failed', "Couldn't reach the dictionary. Try again."],
  ] as const)('look up %s', (status, text) => {
    render(<Harness values={{ ...newValues, front: 'gonna' }} lookup={{ status, word: 'gonna' }} />)
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('dismisses a lookup message', async () => {
    const onDismissLookup = vi.fn()
    const user = userEvent.setup()
    render(<Harness lookup={{ status: 'offline', word: 'x' }} onDismissLookup={onDismissLookup} />)
    await user.click(screen.getByRole('button', { name: 'Hide' }))
    expect(onDismissLookup).toHaveBeenCalledOnce()
  })

  it('speaks Portuguese when the language is Portuguese', async () => {
    await act(async () => setLanguage('pt-BR'))
    render(<Harness values={filledValues} mode="edit" card={storedCard} />)
    expect(screen.getByText('Editar card')).toBeInTheDocument()
    expect(screen.getByText('Próxima revisão em 4 dias · revisado 6 vezes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zerar progresso' })).toBeInTheDocument()
  })
})
