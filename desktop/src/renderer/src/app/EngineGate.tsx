import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { EngineFailedView, EngineUnreachableView, StartingView } from '@/features/app'
import { checkHealth } from '@/lib/api'
import { isDesktop } from '@/lib/runtime'
import type { EngineStatus } from '../../../preload/index.d'

type GateState = EngineStatus | { state: 'unreachable' }

export interface EngineGateProps {
  children: ReactNode
  /** Browser mode: how often `/api/health` is polled (ms). */
  pollMs?: number
  /** Failed polls before "couldn't connect" shows (browser mode). */
  maxStartingAttempts?: number
  /** After this long the starting message changes (ms). */
  slowAfterMs?: number
  /** Replaces the health request (tests). */
  healthCheck?: () => Promise<boolean>
}

/**
 * Shows 0 · App states until the engine answers. Desktop: statuses from the main process
 * (`window.lexi.onEngineStatus`). Browser-only: polls `/api/health`.
 */
export function EngineGate({
  children,
  pollMs = 1000,
  maxStartingAttempts = 3,
  slowAfterMs = 3000,
  healthCheck = checkHealth,
}: EngineGateProps) {
  const [status, setStatus] = useState<GateState>({ state: 'starting' })
  const [slow, setSlow] = useState(false)
  const [tick, setTick] = useState(0)
  const failures = useRef(0)

  // Desktop: events from the main process. A health check covers a "ready" sent before we subscribed.
  useEffect(() => {
    const bridge = window.lexi
    if (!bridge) return
    const off = bridge.onEngineStatus(setStatus)
    let cancelled = false
    void healthCheck().then((ok) => {
      if (ok && !cancelled)
        setStatus((current) => (current.state === 'starting' ? { state: 'ready' } : current))
    })
    return () => {
      cancelled = true
      off()
    }
  }, [healthCheck])

  // Browser: poll until the engine answers (and keep trying after "unreachable").
  useEffect(() => {
    if (isDesktop()) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      const ok = await healthCheck()
      if (cancelled) return
      if (ok) {
        failures.current = 0
        setStatus({ state: 'ready' })
        return
      }
      failures.current += 1
      if (failures.current >= maxStartingAttempts) setStatus({ state: 'unreachable' })
      timer = setTimeout(poll, pollMs)
    }
    void poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [healthCheck, pollMs, maxStartingAttempts, tick])

  useEffect(() => {
    if (status.state !== 'starting') return
    const id = setTimeout(() => setSlow(true), slowAfterMs)
    return () => {
      clearTimeout(id)
      setSlow(false)
    }
  }, [status.state, slowAfterMs])

  const restart = useCallback(async () => {
    setStatus({ state: 'starting' })
    await window.lexi?.restartEngine()
  }, [])

  const retry = useCallback(() => {
    failures.current = 0
    setStatus({ state: 'starting' })
    setTick((n) => n + 1)
  }, [])

  switch (status.state) {
    case 'ready':
      return <>{children}</>
    case 'failed':
      return (
        <EngineFailedView message={status.message} details={status.details} onRestart={restart} />
      )
    case 'unreachable':
      return <EngineUnreachableView onRetry={retry} />
    default:
      return <StartingView slow={slow} />
  }
}
