/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import { useEffect } from 'react'
import { Mascot } from '@/components/domain'
import {
  Banner,
  Button,
  DialogPanel,
  EmptyState,
  ErrorState,
  Field,
  Input,
  toast,
} from '@/components/ui'
import type { Board } from '../types'
import { GuideLayout, Showcase } from './GuideLayout'

const noop = () => undefined

function EmptyGuide() {
  return (
    <GuideLayout
      title="Empty state"
      intro="The one standard empty piece: a line that says what comes next and the action. The mascot is optional."
      anatomy={[
        'Mascot or icon (optional)',
        'Title (what is empty)',
        'Description (what to do)',
        'Actions: one primary at most',
      ]}
      rules={['Never a dead end: always an action.', 'Mascot expressions used: happy, think.']}
    >
      <div className="grid grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            mascot="happy"
            title="Your English starts here"
            description="Pick a level and add your first deck in one click."
            actions={
              <>
                <Button variant="primary">Browse the library</Button>
                <Button>Create a deck</Button>
              </>
            }
          />
        </div>
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            title="No decks match “idioms”"
            description="Try another word."
            actions={<Button>Clear search</Button>}
          />
        </div>
      </div>
    </GuideLayout>
  )
}

function ErrorGuide() {
  return (
    <GuideLayout
      title="Error state"
      intro="Inline card in the place of the content that failed. It says what failed and offers Try again."
      anatomy={[
        'Icon (danger tint)',
        'Title: what failed',
        'Description: what to do',
        'Try again (secondary, loading keeps size)',
      ]}
      rules={[
        'role="alert" so it is announced.',
        'Never a blame line: "Couldn’t load today’s plan".',
      ]}
    >
      <div className="grid max-w-3xl grid-cols-1 gap-4">
        <ErrorState
          title="Couldn’t load today’s plan"
          description="Lexi’s engine didn’t answer."
          onRetry={noop}
        />
        <ErrorState
          title="Couldn’t load today’s plan"
          description="Lexi’s engine didn’t answer."
          onRetry={noop}
          retrying
        />
      </div>
    </GuideLayout>
  )
}

function BannerGuide() {
  return (
    <GuideLayout
      title="Banner"
      intro="A message inside a dialog or panel: couldn’t save, duplicate warning, no API key."
      anatomy={['Icon', 'Title (optional)', 'Message', 'Action (optional)']}
      rules={['Warn and danger are announced (role alert); info and success are polite.']}
    >
      <div className="flex max-w-2xl flex-col gap-3">
        <Banner tone="info" title="New">
          Import from an Anki CSV.
        </Banner>
        <Banner tone="success">Saved. 12 cards added.</Banner>
        <Banner tone="warn">This deck already has “bring up”.</Banner>
        <Banner
          tone="danger"
          title="Couldn’t save the card"
          action={<Button size="sm">Try again</Button>}
        >
          Your values are still here.
        </Banner>
      </div>
    </GuideLayout>
  )
}

function ToastDemo() {
  useEffect(() => {
    const ids = [
      toast.success('Card added', { duration: Infinity }),
      toast.success('Card deleted', {
        duration: Infinity,
        action: { label: 'Undo', onClick: noop },
      }),
      toast.error('Couldn’t save your answer. Try again.', { duration: Infinity }),
    ]
    return () => {
      ids.forEach((id) => toast.dismiss(id))
    }
  }, [])
  return null
}

function ToastGuide() {
  return (
    <GuideLayout
      title="Toast"
      intro="Bottom right. Success after create and edit; delete card has Undo for 5 seconds. The three live toasts are in the corner of this board."
      anatomy={['Icon by tone', 'Message (one line)', 'Action (Undo, Study now), optional']}
      rules={[
        'Toasts float, so they use the shadow instead of only a border.',
        'Announced politely; never the only place an error is shown.',
      ]}
    >
      <ToastDemo />
    </GuideLayout>
  )
}

function DialogGuide() {
  return (
    <GuideLayout
      title="Dialog"
      intro="Radix dialog in two widths (520, 680). Opens in 250 ms, closes in 150 ms; Esc and the overlay close it."
      anatomy={[
        'Title (always present)',
        'Description, optional',
        'Body (scrolls)',
        'Footer: Cancel then the primary',
        'Close button',
      ]}
      rules={[
        'Focus is trapped and returns to the trigger.',
        'One primary action. Saving keeps the button size.',
      ]}
    >
      <div className="flex flex-wrap items-start gap-8">
        <DialogPanel
          title="New deck"
          description="Give it a name and a look."
          footer={
            <>
              <Button>Cancel</Button>
              <Button variant="primary">Create deck</Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <Banner tone="danger">Couldn’t save the deck. Your values are still here.</Banner>
            <Field label="Name">
              <Input defaultValue="Phrasal verbs" />
            </Field>
          </div>
        </DialogPanel>
        <DialogPanel
          title="Delete this deck?"
          description="It has 118 cards. This can’t be undone."
          closeButton={null}
          footer={
            <>
              <Button>Cancel</Button>
              <Button variant="danger">Delete deck</Button>
            </>
          }
        />
      </div>
    </GuideLayout>
  )
}

function MascotMoments() {
  return (
    <Showcase title="Where the mascot appears">
      <Mascot expression="sleepy" size={64} />
      <Mascot expression="wow" size={64} />
      <Mascot expression="cheer" size={64} />
    </Showcase>
  )
}

const guide = (id: string, title: string, Component: () => React.ReactNode): Board => ({
  id,
  title,
  section: 'Component guides',
  layout: 'bare',
  render: () => <Component />,
})

export const boards: Board[] = [
  guide('guide-empty-state', 'Guide · Empty state', EmptyGuide),
  guide('guide-error-state', 'Guide · Error state', ErrorGuide),
  guide('guide-banner', 'Guide · Banner', BannerGuide),
  guide('guide-toast', 'Guide · Toast', ToastGuide),
  guide('guide-dialog', 'Guide · Dialog', DialogGuide),
  guide('guide-mascot-moments', 'Guide · Mascot moments', MascotMoments),
]
