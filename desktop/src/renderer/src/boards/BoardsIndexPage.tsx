import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { boards, groupBoards, installBoardsGlobal } from './registry'

/** `#/__boards`: every board grouped by screen number. Dev tooling, not translated. */
export function BoardsIndexPage() {
  const [params] = useSearchParams()
  const theme = params.get('theme')
  const suffix = theme ? `?theme=${theme}` : ''
  useEffect(() => {
    installBoardsGlobal()
  }, [])
  return (
    <main className="mx-auto max-w-3xl p-10 text-fg">
      <h1 className="text-heading font-bold">State gallery</h1>
      <p className="mt-1 text-body text-fg-muted">
        {boards.length} boards. Add <code className="font-mono">?theme=dark</code> or{' '}
        <code className="font-mono">?lang=pt-BR</code> to any board.
      </p>
      <div className="mt-8 flex flex-col gap-8">
        {groupBoards(boards).map((group) => (
          <section key={group.section} aria-labelledby={`s-${group.section}`}>
            <h2 id={`s-${group.section}`} className="text-title font-semibold">
              {group.section}
            </h2>
            <ul className="mt-2 flex flex-col">
              {group.boards.map((board) => (
                <li key={board.id}>
                  <Link
                    to={`/__boards/${board.id}${suffix}`}
                    className="-mx-3 flex items-baseline justify-between gap-4 rounded-md px-3 py-1.5 text-body hover:bg-tint-hover"
                  >
                    <span>{board.title}</span>
                    <code className="font-mono text-caption text-fg-muted">{board.id}</code>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
