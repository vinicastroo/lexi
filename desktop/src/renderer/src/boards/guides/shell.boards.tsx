/* eslint-disable react-refresh/only-export-components -- boards modules export `boards` next to local components */
import { DeckTile, PageHeader } from '@/components/domain'
import { Button, DialogPanel } from '@/components/ui'
import type { Board } from '../types'

function ShellSample() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Decks"
        description="Sidebar 240, content up to 1040. The selected nav item has the tint and an accent icon."
        actions={<Button variant="primary">New deck</Button>}
      />
      <div className="grid grid-cols-3 gap-4">
        <DeckTile
          name="Work · Basic"
          cover="work"
          color="sky"
          topic="work"
          level="basic"
          due={12}
          newCount={3}
          total={15}
          mastery={0.3}
        />
        <DeckTile
          name="Travel · Intermediate"
          cover="travel"
          color="tangerine"
          topic="travel"
          level="intermediate"
          due={0}
          newCount={15}
          total={15}
        />
        <DeckTile
          name="My custom deck"
          cover="books"
          color="grape"
          due={3}
          total={1234}
          mastery={0.7}
        />
      </div>
    </div>
  )
}

export const boards: Board[] = [
  {
    id: 'guide-app-shell',
    title: 'Guide · App shell',
    section: 'Component guides',
    layout: 'app',
    nav: 'decks',
    render: () => <ShellSample />,
  },
  {
    id: 'guide-dialog-layout',
    title: 'Guide · Dialog over a dimmed page',
    section: 'Component guides',
    layout: 'dialog',
    render: () => (
      <DialogPanel
        title="Discard changes?"
        description="You have unsaved changes in this card."
        footer={
          <>
            <Button>Keep editing</Button>
            <Button variant="danger">Discard</Button>
          </>
        }
      />
    ),
  },
]
