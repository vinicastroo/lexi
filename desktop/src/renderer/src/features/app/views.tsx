import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, EmptyState, toast } from '@/components/ui'
import { Mascot } from '@/components/domain'

/** Centred, full-window frame shared by the engine states. */
function Frame({ children }: { children: React.ReactNode }) {
  return <main className="grid h-full place-items-center bg-bg p-8">{children}</main>
}

export interface StartingViewProps {
  /** After 3 s the line changes to "Still starting, first launch takes a bit longer". */
  slow?: boolean
}

/** 0 · App · starting: the engine (Python) is booting. */
export function StartingView({ slow = false }: StartingViewProps) {
  const { t } = useTranslation('app')
  return (
    <Frame>
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <Mascot expression="sleepy" size={128} />
        <h1 className="text-title font-semibold text-fg">{t('engine.starting.title')}</h1>
        <p className="h-6 text-body text-fg-muted">{slow ? t('engine.starting.slow') : ''}</p>
      </div>
    </Frame>
  )
}

export interface EngineFailedViewProps {
  /** Short message from the engine manager. */
  message?: string
  /** Stderr tail and exit code, for the copy button. */
  details?: string
  onRestart: () => void | Promise<void>
}

/** 0 · App · engine failed: restart or copy the details. */
export function EngineFailedView({ message, details, onRestart }: EngineFailedViewProps) {
  const { t } = useTranslation('app')
  const [restarting, setRestarting] = useState(false)

  const restart = async () => {
    setRestarting(true)
    try {
      await onRestart()
    } finally {
      setRestarting(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText([message, details].filter(Boolean).join('\n\n'))
      toast.success(t('engine.failed.copied'))
    } catch {
      // clipboard blocked: nothing else to do, the details stay selectable below
    }
  }

  return (
    <Frame>
      <EmptyState
        mascot="wow"
        title={t('engine.failed.title')}
        description={t('engine.failed.body')}
        actions={
          <>
            <Button variant="primary" loading={restarting} onClick={restart}>
              {t('engine.failed.restart')}
            </Button>
            <Button variant="secondary" onClick={copy}>
              {t('engine.failed.copyDetails')}
            </Button>
          </>
        }
      />
    </Frame>
  )
}

export interface EngineUnreachableViewProps {
  onRetry: () => void
}

/** Browser-only mode: `/api/health` doesn't answer (the engine isn't running). */
export function EngineUnreachableView({ onRetry }: EngineUnreachableViewProps) {
  const { t } = useTranslation('app')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (busy) {
      const id = setTimeout(() => setBusy(false), 800)
      return () => clearTimeout(id)
    }
  }, [busy])
  return (
    <Frame>
      <EmptyState
        mascot="wow"
        title={t('engine.unreachable.title')}
        description={t('engine.unreachable.body')}
        actions={
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              setBusy(true)
              onRetry()
            }}
          >
            {t('engine.unreachable.retry')}
          </Button>
        }
      />
    </Frame>
  )
}
