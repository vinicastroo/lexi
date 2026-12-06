import type { Board } from '@/boards/types'
import { EngineFailedView, EngineUnreachableView, StartingView } from './views'

const SECTION = '0 · App'

const DETAILS = [
  'Traceback (most recent call last):',
  '  File "lexi_api/__main__.py", line 41, in main',
  '    run_migrations(settings)',
  'sqlite3.OperationalError: database is locked',
].join('\n')

function board(id: string, state: string, render: () => React.ReactNode): Board {
  return {
    id: `0-app-${id}`,
    title: `0 · App · ${state}`,
    section: SECTION,
    layout: 'full',
    render,
  }
}

export const boards: Board[] = [
  board('starting', 'starting', () => <StartingView />),
  board('starting-slow', 'still starting', () => <StartingView slow />),
  board('engine-failed', 'engine failed', () => (
    <EngineFailedView
      message="The engine exited before it was ready (code 1)."
      details={DETAILS}
      onRestart={() => undefined}
    />
  )),
  board('unreachable', 'couldn’t connect (browser mode)', () => (
    <EngineUnreachableView onRetry={() => undefined} />
  )),
]
