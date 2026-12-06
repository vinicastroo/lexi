import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { setLanguage } from '@/i18n'
import { applyTheme, type ThemeSetting } from '@/lib/theme'
import { BoardFrame } from './BoardFrame'
import { getBoard, installBoardsGlobal } from './registry'

/** `#/__boards/<id>?theme=light|dark&lang=en|pt-BR`: one board, ready to screenshot. */
export function BoardPage() {
  const { boardId } = useParams()
  const [params] = useSearchParams()
  const theme = params.get('theme')
  const lang = params.get('lang') === 'pt-BR' ? 'pt-BR' : 'en'
  const board = getBoard(boardId)

  useEffect(() => {
    installBoardsGlobal()
  }, [])

  useEffect(() => {
    applyTheme(theme === 'light' || theme === 'dark' ? (theme as ThemeSetting) : 'system')
    return () => applyTheme('system')
  }, [theme])

  useEffect(() => {
    setLanguage(lang)
  }, [lang])

  if (!board) {
    return (
      <main className="p-10 text-body text-fg">
        <p>Board not found: {boardId}</p>
        <Link to="/__boards" className="text-info-text underline">
          All boards
        </Link>
      </main>
    )
  }
  return <BoardFrame board={board} />
}
