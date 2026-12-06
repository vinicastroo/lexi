/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import { Check, Search, Volume2 } from 'lucide-react'
import { useState } from 'react'
import {
  Button,
  Checkbox,
  Field,
  IconButton,
  Input,
  SearchInput,
  SegmentedControl,
  Select,
  Slider,
  Textarea,
} from '@/components/ui'
import type { Board } from '../types'
import { GuideLayout, Showcase, StatesMatrix } from './GuideLayout'
import { STATES } from './states'

const noop = () => undefined

function ButtonGuide() {
  const variants = ['primary', 'secondary', 'ghost', 'danger'] as const
  const rows = variants.map((variant) => ({
    label: variant,
    hint: {
      primary: 'ink ladder',
      secondary: 'bordered',
      ghost: 'borderless',
      danger: 'destructive confirm',
    }[variant],
    cells: [
      <Button key="n" variant={variant}>
        Study now
      </Button>,
      <Button key="h" variant={variant} data-force="hover">
        Study now
      </Button>,
      <Button key="p" variant={variant} data-force="pressed">
        Study now
      </Button>,
      <Button key="f" variant={variant} data-force="focus">
        Study now
      </Button>,
      <Button key="d" variant={variant} disabled>
        Study now
      </Button>,
      <Button key="l" variant={variant} loading>
        Study now
      </Button>,
      variant === 'primary' || variant === 'danger' ? null : (
        <Button key="s" variant={variant} selected>
          Study now
        </Button>
      ),
    ],
  }))
  return (
    <GuideLayout
      title="Button"
      intro="Primary, secondary, ghost and danger, in three sizes. One primary per screen."
      anatomy={[
        'Container (radius md, 32 / 40 / 48 px tall)',
        'Icon (Lucide, 1.75 stroke), optional',
        'Label (semibold, verb first)',
        'Key hint (Kbd), optional',
      ]}
      rules={[
        'Bordered (secondary): hover only darkens the border; pressed fills; selected inks the border.',
        'Borderless (ghost): tints, hover subtler than selected; the weight never changes.',
        'Loading keeps the exact size: label hidden, spinner centred, clicks ignored, aria-busy.',
        'Focus ring only from the keyboard. Disabled says "not now" one way: muted text.',
      ]}
    >
      <StatesMatrix columns={STATES} rows={rows} />
      <Showcase title="Sizes, icon and key hint">
        <Button size="sm" variant="secondary">
          Small 32
        </Button>
        <Button size="md" variant="secondary">
          Medium 40
        </Button>
        <Button size="lg" variant="primary" kbd="Space">
          Show answer
        </Button>
        <Button variant="secondary" icon={<Check size={16} strokeWidth={1.75} />}>
          With icon
        </Button>
        <Button variant="primary" kbd="Ctrl+Enter">
          Save and add another
        </Button>
      </Showcase>
    </GuideLayout>
  )
}

function IconButtonGuide() {
  const rows = (['ghost', 'secondary'] as const).map((variant) => ({
    label: variant,
    cells: [
      <IconButton key="n" label="Listen" variant={variant}>
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="h" label="Listen" variant={variant} data-force="hover">
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="p" label="Listen" variant={variant} data-force="pressed">
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="f" label="Listen" variant={variant} data-force="focus">
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="d" label="Listen" variant={variant} disabled>
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="l" label="Listen" variant={variant} loading>
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
      <IconButton key="s" label="Listen" variant={variant} selected>
        <Volume2 size={18} strokeWidth={1.75} />
      </IconButton>,
    ],
  }))
  return (
    <GuideLayout
      title="Icon button"
      intro="Icon only, so the label is required: it names the button for screen readers and shows as a tooltip."
      anatomy={[
        'Square container (32 / 40 / 48)',
        'Lucide icon, 18 px',
        'Tooltip with the label (hover and keyboard focus)',
      ]}
      rules={[
        'Same interaction rules as Button.',
        'Never ship one without `label`: TypeScript refuses it.',
      ]}
    >
      <StatesMatrix rows={rows} />
    </GuideLayout>
  )
}

function FieldGuide() {
  const [range, setRange] = useState(90)
  return (
    <GuideLayout
      title="Field, Input, Textarea, Select, Slider"
      intro="A Field gives any control its label, optional tag, hint, error and counter, and wires the ids for assistive tech."
      anatomy={[
        'Label (small, semibold) with "(optional)" tag',
        'Counter, near the limit it turns warn, over it danger',
        'Control: 40 px, radius md, bordered',
        'Hint or error under it (error first, role alert)',
      ]}
      rules={[
        'Bordered: hover darkens the border; focus uses the focus colour; error uses danger.',
        'Fields never load, so there is no loading state.',
        'Required fields carry no tag; optional ones say "optional".',
      ]}
    >
      <StatesMatrix
        columns={['Normal', 'Hover', 'Focus', 'Disabled', 'Error']}
        rows={[
          {
            label: 'Input',
            cells: [
              <Input key="n" placeholder="English word" readOnly={false} onChange={noop} />,
              <Input key="h" placeholder="English word" data-force="hover" onChange={noop} />,
              <Input key="f" defaultValue="thunderstorm" data-force="focus" onChange={noop} />,
              <Input key="d" defaultValue="thunderstorm" disabled />,
              <Input key="e" placeholder="Required" invalid onChange={noop} />,
            ],
          },
          {
            label: 'Select',
            cells: [
              <Select key="n" defaultValue="b">
                <option value="b">Basic</option>
              </Select>,
              <Select key="h" defaultValue="b" data-force="hover">
                <option value="b">Basic</option>
              </Select>,
              <Select key="f" defaultValue="b" data-force="focus">
                <option value="b">Basic</option>
              </Select>,
              <Select key="d" defaultValue="b" disabled>
                <option value="b">Basic</option>
              </Select>,
              <Select key="e" defaultValue="b" invalid>
                <option value="b">Basic</option>
              </Select>,
            ],
          },
        ]}
      />
      <div className="grid grid-cols-2 gap-8">
        <div className="flex flex-col gap-5">
          <Field label="Front" hint="The English word or phrase.">
            <Input defaultValue="to put up with something you can't change" />
          </Field>
          <Field label="Example sentence" optional counter={{ value: 468, max: 500 }}>
            <Textarea defaultValue="She learned to put up with the noise from the street because the flat was close to the office and the rent was fair." />
          </Field>
          <Field label="Meaning" error="Add the meaning in Portuguese.">
            <Input invalid />
          </Field>
        </div>
        <div className="flex flex-col gap-5">
          <Field label="Search decks">
            <SearchInput leading={<Search size={16} strokeWidth={1.75} />} placeholder="Search" />
          </Field>
          <Field label="Desired retention" hint="Higher means more reviews.">
            <Slider
              min={80}
              max={97}
              value={range}
              onValueChange={setRange}
              valueText={`${range}%`}
            />
          </Field>
        </div>
      </div>
    </GuideLayout>
  )
}

function SegmentedGuide() {
  const options = [
    { value: 'all', label: 'All' },
    { value: 'basic', label: 'Basic' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' },
  ]
  const single = (label: string, force?: 'hover' | 'pressed' | 'focus', disabled?: boolean) => (
    <SegmentedControl
      label={label}
      options={[{ value: 'x', label: 'Basic', force, disabled }]}
      value="y"
      onChange={noop}
    />
  )
  return (
    <GuideLayout
      title="Segmented control"
      intro="A radio group drawn as bordered buttons: level filters, theme, language."
      anatomy={[
        'Group (radiogroup, named by its label)',
        'Segment: bordered, radius md',
        'Selected: border inked, weight unchanged',
      ]}
      rules={[
        'Arrow keys move and select (native radios).',
        'Hover darkens only the border; selected is stronger than hover.',
      ]}
    >
      <StatesMatrix
        columns={['Normal', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Selected']}
        rows={[
          {
            label: 'Segment',
            cells: [
              single('Normal'),
              single('Hover', 'hover'),
              single('Pressed', 'pressed'),
              single('Focus', 'focus'),
              single('Disabled', undefined, true),
              <SegmentedControl
                key="s"
                label="Selected"
                options={[{ value: 'x', label: 'Basic' }]}
                value="x"
                onChange={noop}
              />,
            ],
          },
        ]}
      />
      <Showcase title="In use">
        <SegmentedControl label="Level" options={options} value="intermediate" onChange={noop} />
        <SegmentedControl
          label="Theme"
          size="sm"
          options={options.slice(0, 3)}
          value="all"
          onChange={noop}
        />
      </Showcase>
    </GuideLayout>
  )
}

function CheckboxGuide() {
  return (
    <GuideLayout
      title="Checkbox"
      intro="A native checkbox with a bordered box that inks when checked. Used in the AI preview list and settings."
      anatomy={[
        'Box (20 px, radius sm)',
        'Check mark (on-primary)',
        'Label and optional description',
      ]}
      rules={[
        'Hover darkens the border; checked fills with ink.',
        'The whole label is the hit area.',
      ]}
    >
      <StatesMatrix
        columns={['Normal', 'Hover', 'Focus', 'Disabled']}
        rows={[
          {
            label: 'Unchecked',
            cells: [
              <Checkbox key="n" label="Phrasal verbs" onChange={noop} />,
              <Checkbox key="h" label="Phrasal verbs" data-force="hover" onChange={noop} />,
              <Checkbox key="f" label="Phrasal verbs" data-force="focus" onChange={noop} />,
              <Checkbox key="d" label="Phrasal verbs" disabled onChange={noop} />,
            ],
          },
          {
            label: 'Checked',
            cells: [
              <Checkbox key="n" label="Phrasal verbs" checked onChange={noop} />,
              <Checkbox key="h" label="Phrasal verbs" checked data-force="hover" onChange={noop} />,
              <Checkbox key="f" label="Phrasal verbs" checked data-force="focus" onChange={noop} />,
              <Checkbox key="d" label="Phrasal verbs" checked disabled onChange={noop} />,
            ],
          },
        ]}
      />
    </GuideLayout>
  )
}

export const boards: Board[] = [
  {
    id: 'guide-button',
    title: 'Guide · Button',
    section: 'Component guides',
    layout: 'bare',
    render: () => <ButtonGuide />,
  },
  {
    id: 'guide-icon-button',
    title: 'Guide · Icon button',
    section: 'Component guides',
    layout: 'bare',
    render: () => <IconButtonGuide />,
  },
  {
    id: 'guide-field',
    title: 'Guide · Field, Input, Textarea',
    section: 'Component guides',
    layout: 'bare',
    render: () => <FieldGuide />,
  },
  {
    id: 'guide-segmented-control',
    title: 'Guide · Segmented control',
    section: 'Component guides',
    layout: 'bare',
    render: () => <SegmentedGuide />,
  },
  {
    id: 'guide-checkbox',
    title: 'Guide · Checkbox',
    section: 'Component guides',
    layout: 'bare',
    render: () => <CheckboxGuide />,
  },
]
