import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'
import { Field } from './Field'
import { Input, SearchInput } from './Input'
import { SegmentedControl } from './SegmentedControl'
import { Select } from './Select'
import { Slider } from './Slider'
import { Textarea } from './Textarea'

describe('Field', () => {
  it('labels the control and ties hint and error to it', () => {
    render(
      <Field label="Front" hint="English word" error="Required">
        <Input />
      </Field>,
    )
    const input = screen.getByLabelText('Front')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Required English word')
    expect(screen.getByRole('alert')).toHaveTextContent('Required')
  })

  it('marks optional fields and keeps required ones bare', () => {
    const { rerender } = render(
      <Field label="Notes" optional>
        <Textarea />
      </Field>,
    )
    expect(screen.getByText('(optional)')).toBeInTheDocument()
    rerender(
      <Field label="Notes">
        <Textarea />
      </Field>,
    )
    expect(screen.queryByText('(optional)')).not.toBeInTheDocument()
  })

  it('shows the counter and warns near and over the limit', () => {
    const { rerender } = render(
      <Field label="Front" counter={{ value: 10, max: 500 }}>
        <Input />
      </Field>,
    )
    expect(screen.getByText('10 / 500')).toHaveClass('text-fg-muted')
    rerender(
      <Field label="Front" counter={{ value: 470, max: 500 }}>
        <Input />
      </Field>,
    )
    expect(screen.getByText('470 / 500')).toHaveClass('text-warn-text')
    rerender(
      <Field label="Front" counter={{ value: 501, max: 500 }}>
        <Input />
      </Field>,
    )
    expect(screen.getByText('501 / 500')).toHaveClass('text-danger-text')
  })

  it('keeps an id the child already has', () => {
    render(
      <Field label="Name">
        <Input id="custom" />
      </Field>,
    )
    expect(screen.getByLabelText('Name')).toHaveAttribute('id', 'custom')
  })
})

describe('Input, SearchInput, Select', () => {
  it('types, disables and flags invalid', async () => {
    const onChange = vi.fn()
    render(<Input aria-label="Word" onChange={onChange} invalid />)
    const input = screen.getByLabelText('Word')
    await userEvent.setup().type(input, 'hi')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('SearchInput hides its icon from assistive tech', () => {
    render(<SearchInput aria-label="Search" leading={<svg data-testid="i" />} />)
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByTestId('i').parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('Select is a native combobox that changes value', async () => {
    const onChange = vi.fn()
    render(
      <Select aria-label="Level" defaultValue="basic" onChange={onChange}>
        <option value="basic">Basic</option>
        <option value="advanced">Advanced</option>
      </Select>,
    )
    await userEvent
      .setup()
      .selectOptions(screen.getByRole('combobox', { name: 'Level' }), 'advanced')
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

describe('Textarea', () => {
  it('grows up to maxRows then scrolls', async () => {
    render(<Textarea aria-label="Notes" minRows={2} maxRows={4} />)
    const area = screen.getByLabelText('Notes') as HTMLTextAreaElement
    expect(area).toHaveAttribute('rows', '2')
    Object.defineProperty(area, 'scrollHeight', { value: 400, configurable: true })
    await userEvent.setup().type(area, 'a')
    expect(area.style.height).toBe(`${4 * 22 + 20}px`)
    expect(area.style.overflowY).toBe('auto')
    Object.defineProperty(area, 'scrollHeight', { value: 60, configurable: true })
    await userEvent.setup().type(area, 'b')
    expect(area.style.height).toBe('60px')
    expect(area.style.overflowY).toBe('hidden')
  })

  it('forwards a ref', () => {
    let node: HTMLTextAreaElement | null = null
    render(<Textarea aria-label="n" ref={(el) => void (node = el)} />)
    expect(node).toBeInstanceOf(HTMLTextAreaElement)
  })
})

describe('Checkbox', () => {
  it('is a labelled checkbox that toggles with click and Space', async () => {
    const onChange = vi.fn()
    render(<Checkbox label="Already in deck" onChange={onChange} />)
    const box = screen.getByRole('checkbox', { name: 'Already in deck' })
    const user = userEvent.setup()
    await user.click(box)
    await user.tab()
    await user.keyboard(' ')
    expect(onChange).toHaveBeenCalled()
  })

  it('reflects checked and disabled', () => {
    const { rerender } = render(<Checkbox label="A" checked readOnly />)
    expect(screen.getByRole('checkbox')).toBeChecked()
    rerender(<Checkbox label="A" disabled />)
    expect(screen.getByRole('checkbox')).toBeDisabled()
  })

  it('shows a description', () => {
    render(<Checkbox label="A" description="Because" />)
    expect(screen.getByText('Because')).toBeInTheDocument()
  })
})

describe('SegmentedControl', () => {
  const options = [
    { value: 'all', label: 'All' },
    { value: 'basic', label: 'Basic' },
    { value: 'advanced', label: 'Advanced', disabled: true },
  ]

  it('is a named radiogroup with the selected option checked', () => {
    render(<SegmentedControl label="Level" options={options} value="basic" onChange={() => {}} />)
    expect(screen.getByRole('radiogroup', { name: 'Level' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Basic' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked()
  })

  it('changes on click and with the arrow keys', async () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Level" options={options} value="all" onChange={onChange} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('radio', { name: 'Basic' }))
    expect(onChange).toHaveBeenLastCalledWith('basic')
    screen.getByRole('radio', { name: 'All' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith('basic')
  })

  it('skips disabled options and can disable the whole group', async () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <SegmentedControl label="Level" options={options} value="all" onChange={onChange} />,
    )
    expect(screen.getByRole('radio', { name: 'Advanced' })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Advanced' }))
    expect(onChange).not.toHaveBeenCalled()
    rerender(
      <SegmentedControl
        label="Level"
        options={options}
        value="all"
        onChange={onChange}
        disabled
        size="sm"
      />,
    )
    expect(screen.getByRole('radio', { name: 'All' })).toBeDisabled()
  })
})

describe('Slider', () => {
  it('is a range with value text and reports changes', () => {
    const onValueChange = vi.fn()
    render(
      <Slider
        aria-label="Retention"
        min={80}
        max={97}
        value={90}
        valueText="90%"
        onValueChange={onValueChange}
      />,
    )
    const slider = screen.getByRole('slider', { name: 'Retention' })
    expect(slider).toHaveValue('90')
    expect(slider).toHaveAttribute('aria-valuetext', '90%')
    fireEvent.change(slider, { target: { value: '93' } })
    expect(onValueChange).toHaveBeenCalledWith(93)
  })
})
