import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineStatus, LexiBridge } from '../../../preload/index.d'
import { EngineGate } from './EngineGate'

function installBridge() {
  let listener: (status: EngineStatus) => void = () => {}
  const off = vi.fn()
  const bridge: LexiBridge = {
    getConfig: vi.fn(),
    onEngineStatus: vi.fn((fn) => {
      listener = fn
      return off
    }),
    restartEngine: vi.fn().mockResolvedValue(undefined),
    openExternal: vi.fn(),
  }
  window.lexi = bridge
  return { bridge, off, emit: (status: EngineStatus) => act(() => listener(status)) }
}

afterEach(() => {
  delete window.lexi
})

describe('EngineGate · desktop', () => {
  it('shows "starting" until the main process says ready', async () => {
    const { emit } = installBridge()
    render(
      <EngineGate healthCheck={async () => false}>
        <p>App</p>
      </EngineGate>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Starting Lexi…')
    expect(screen.queryByText('App')).not.toBeInTheDocument()
    emit({ state: 'ready' })
    expect(screen.getByText('App')).toBeInTheDocument()
  })

  it('covers a "ready" that came before we subscribed, through a health check', async () => {
    installBridge()
    render(
      <EngineGate healthCheck={async () => true}>
        <p>App</p>
      </EngineGate>,
    )
    expect(await screen.findByText('App')).toBeInTheDocument()
  })

  it('shows the failure and restarts the engine', async () => {
    const { bridge, emit } = installBridge()
    render(
      <EngineGate healthCheck={async () => false}>
        <p>App</p>
      </EngineGate>,
    )
    emit({ state: 'failed', message: 'exit 1', details: 'Traceback…' })
    expect(screen.getByRole('heading', { name: "Lexi's engine didn't start" })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Restart' }))
    expect(bridge.restartEngine).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Starting Lexi…')
    emit({ state: 'ready' })
    expect(screen.getByText('App')).toBeInTheDocument()
  })

  it('copies the error details', async () => {
    const { emit } = installBridge()
    const user = userEvent.setup()
    render(
      <EngineGate healthCheck={async () => false}>
        <p>App</p>
      </EngineGate>,
    )
    emit({ state: 'failed', message: 'exit 1', details: 'Traceback…' })
    await user.click(screen.getByRole('button', { name: 'Copy error details' }))
    await expect(navigator.clipboard.readText()).resolves.toBe('exit 1\n\nTraceback…')
  })

  it('unsubscribes on unmount', () => {
    const { off } = installBridge()
    const { unmount } = render(
      <EngineGate healthCheck={async () => false}>
        <p>App</p>
      </EngineGate>,
    )
    unmount()
    expect(off).toHaveBeenCalled()
  })

  it('says the first launch is slow after a while', () => {
    vi.useFakeTimers()
    installBridge()
    render(
      <EngineGate healthCheck={async () => false} slowAfterMs={3000}>
        <p>App</p>
      </EngineGate>,
    )
    expect(screen.queryByText(/Still starting/)).not.toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(3100)
    })
    expect(screen.getByText('Still starting, first launch takes a bit longer')).toBeInTheDocument()
  })
})

describe('EngineGate · browser', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  it('polls the health check until the engine answers', async () => {
    const health = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    render(
      <EngineGate healthCheck={health} pollMs={500}>
        <p>App</p>
      </EngineGate>,
    )
    expect(screen.getByRole('status')).toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600)
    })
    expect(screen.getByText('App')).toBeInTheDocument()
    expect(health).toHaveBeenCalledTimes(2)
  })

  it('says it could not connect after a few failures, and keeps trying', async () => {
    const health = vi.fn().mockResolvedValue(false)
    render(
      <EngineGate healthCheck={health} pollMs={100} maxStartingAttempts={3}>
        <p>App</p>
      </EngineGate>,
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(
      screen.getByRole('heading', { name: "Couldn't connect to Lexi's engine" }),
    ).toBeInTheDocument()
    health.mockResolvedValue(true)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(screen.getByText('App')).toBeInTheDocument()
  })

  it('Try again restarts the check', async () => {
    const health = vi.fn().mockResolvedValue(false)
    render(
      <EngineGate healthCheck={health} pollMs={50} maxStartingAttempts={1}>
        <p>App</p>
      </EngineGate>,
    )
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument(),
    )
    const calls = health.mock.calls.length
    health.mockResolvedValue(true)
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByText('App')).toBeInTheDocument())
    expect(health.mock.calls.length).toBeGreaterThan(calls)
  })
})
