import type { ChildProcess, SpawnOptions } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import {
  CORS_ORIGINS,
  EngineManager,
  findFreePort,
  generateToken,
  parseCommandLine,
  resolveEngineCommand,
  type EngineOptions,
  type EngineStatus,
  type TimerApi,
} from './engine'

/** A scheduler we drive by hand, so no test waits on real time. */
class FakeTimers implements TimerApi {
  now = 0
  private seq = 0
  private tasks = new Map<number, { at: number; fn: () => void }>()
  setTimeout(fn: () => void, ms: number): number {
    const id = ++this.seq
    this.tasks.set(id, { at: this.now + ms, fn })
    return id
  }
  clearTimeout(handle: unknown): void {
    if (typeof handle === 'number') this.tasks.delete(handle)
  }
  get pending(): number {
    return this.tasks.size
  }
  async advance(ms: number): Promise<void> {
    const target = this.now + ms
    for (;;) {
      const next = [...this.tasks.entries()]
        .filter(([, task]) => task.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0]
      if (!next) break
      this.tasks.delete(next[0])
      this.now = next[1].at
      next[1].fn()
      await flush()
    }
    this.now = target
    await flush()
  }
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve))

class FakeChild extends EventEmitter {
  pid = 4242
  stdin = Object.assign(new PassThrough(), { end: vi.fn() })
  stdout = new PassThrough()
  stderr = new PassThrough()
  killed: (NodeJS.Signals | number | undefined)[] = []
  /** When false the child ignores kill requests (a stuck process). */
  diesOnKill = true
  kill = vi.fn((signal?: NodeJS.Signals | number) => {
    this.killed.push(signal)
    if (this.diesOnKill || signal === 'SIGKILL')
      this.exit(null, typeof signal === 'string' ? signal : 'SIGTERM')
    return true
  })
  exit(code: number | null, signal: NodeJS.Signals | null = null) {
    this.emit('exit', code, signal)
    this.emit('close', code, signal)
  }
  say(text: string) {
    this.stdout.write(text)
  }
  complain(text: string) {
    this.stderr.write(text)
  }
}

interface Harness {
  manager: EngineManager
  timers: FakeTimers
  children: FakeChild[]
  spawn: ReturnType<typeof vi.fn>
  fetch: ReturnType<typeof vi.fn>
  statuses: EngineStatus[]
  logs: string[]
}

function harness(overrides: Partial<EngineOptions> = {}): Harness {
  const timers = new FakeTimers()
  const children: FakeChild[] = []
  const spawn = vi.fn((command: string, _args: string[], _options: SpawnOptions) => {
    if (command === 'taskkill')
      return Object.assign(new EventEmitter(), { pid: 1 }) as unknown as ChildProcess
    const child = new FakeChild()
    children.push(child)
    return child as unknown as ChildProcess
  })
  const fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'))
  const logs: string[] = []
  const manager = new EngineManager({
    userDataDir: '/data/Lexi',
    isPackaged: false,
    resourcesPath: '/res',
    backendDir: '/repo/backend',
    platform: 'linux',
    env: {},
    spawn,
    findFreePort: async () => 4321,
    fetch,
    timers,
    log: (line) => logs.push(line),
    randomToken: () => 'test-token',
    ...overrides,
  })
  const statuses: EngineStatus[] = []
  manager.onStatus((status) => statuses.push(status))
  return { manager, timers, children, spawn, fetch, statuses, logs }
}

/** Starts the engine and waits until the child has been spawned. */
async function startEngine(h: Harness) {
  const result = h.manager.start()
  await flush()
  return { result, child: h.children[h.children.length - 1]! }
}

describe('parseCommandLine', () => {
  it('splits on whitespace and honours quotes', () => {
    expect(parseCommandLine(`node "my script.mjs" --flag='a b' plain`)).toEqual([
      'node',
      'my script.mjs',
      '--flag=a b',
      'plain',
    ])
  })

  it('keeps empty quoted arguments and ignores extra spaces', () => {
    expect(parseCommandLine('  a   ""  b ')).toEqual(['a', '', 'b'])
    expect(parseCommandLine('')).toEqual([])
  })
})

describe('resolveEngineCommand', () => {
  const base = { resourcesPath: '/res', backendDir: '/repo/backend' }

  it('uses uv against the backend project in development', () => {
    expect(
      resolveEngineCommand({ ...base, isPackaged: false, env: {}, platform: 'linux' }),
    ).toEqual({
      command: 'uv',
      args: ['run', '--project', '/repo/backend', 'python', '-m', 'lexi_api'],
      cwd: '/repo/backend',
    })
  })

  it('uses uv.exe on Windows in development', () => {
    expect(
      resolveEngineCommand({ ...base, isPackaged: false, env: {}, platform: 'win32' }).command,
    ).toBe('uv.exe')
  })

  it('uses the PyInstaller binary from the resources when packaged', () => {
    const posix = resolveEngineCommand({ ...base, isPackaged: true, env: {}, platform: 'linux' })
    expect(posix.command).toBe('/res/backend/lexi-backend/lexi-backend')
    expect(posix.cwd).toBe('/res/backend/lexi-backend')
    const win = resolveEngineCommand({
      resourcesPath: 'C:\\app\\resources',
      backendDir: '',
      isPackaged: true,
      env: {},
      platform: 'win32',
    })
    expect(win.command.endsWith('lexi-backend.exe')).toBe(true)
  })

  it('lets LEXI_BACKEND_CMD override both', () => {
    const env = { LEXI_BACKEND_CMD: 'node "scripts/fake engine.mjs" --x' }
    for (const isPackaged of [false, true]) {
      const cmd = resolveEngineCommand({ ...base, isPackaged, env, platform: 'linux' })
      expect(cmd.command).toBe('node')
      expect(cmd.args).toEqual(['scripts/fake engine.mjs', '--x'])
    }
  })

  it('ignores a blank LEXI_BACKEND_CMD', () => {
    const cmd = resolveEngineCommand({
      ...base,
      isPackaged: false,
      env: { LEXI_BACKEND_CMD: '   ' },
      platform: 'linux',
    })
    expect(cmd.command).toBe('uv')
  })
})

describe('helpers', () => {
  it('generates 32-byte base64url tokens', () => {
    const token = generateToken()
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(generateToken()).not.toBe(token)
  })

  it('finds a free loopback port', async () => {
    const port = await findFreePort()
    expect(port).toBeGreaterThan(0)
    expect(port).toBeLessThan(65536)
  })
})

describe('EngineManager start', () => {
  it('spawns with the engine environment and hides the Windows console', async () => {
    const h = harness({ env: { PATH: '/usr/bin' } })
    await startEngine(h)

    const [command, args, options] = h.spawn.mock.calls[0] as [string, string[], SpawnOptions]
    expect(command).toBe('uv')
    expect(args).toEqual(['run', '--project', '/repo/backend', 'python', '-m', 'lexi_api'])
    expect(options.cwd).toBe('/repo/backend')
    expect(options.windowsHide).toBe(true)
    expect(options.stdio).toEqual(['pipe', 'pipe', 'pipe'])
    expect(options.env).toMatchObject({
      PATH: '/usr/bin',
      LEXI_PORT: '4321',
      LEXI_API_TOKEN: 'test-token',
      LEXI_DATA_DIR: '/data/Lexi',
      LEXI_CORS_ORIGINS: CORS_ORIGINS,
      LEXI_WATCH_STDIN: '1',
      LEXI_ENV: 'development',
    })
  })

  it('marks packaged runs as production', async () => {
    const h = harness({ isPackaged: true })
    await startEngine(h)
    expect((h.spawn.mock.calls[0]![2] as SpawnOptions).env?.LEXI_ENV).toBe('production')
  })

  it('exposes the connection as soon as the port is chosen', async () => {
    const h = harness()
    const pending = h.manager.whenConfigured()
    await startEngine(h)
    await expect(pending).resolves.toEqual({
      apiBaseUrl: 'http://127.0.0.1:4321',
      apiToken: 'test-token',
    })
    expect(h.manager.getConnection()).toEqual(await pending)
  })

  it('becomes ready when the engine prints LEXI_READY', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    expect(h.manager.getStatus()).toEqual({ state: 'starting' })

    child.say('INFO migrations done\nLEXI_READY port=4321\n')
    await expect(result).resolves.toEqual({ state: 'ready' })
    expect(h.statuses).toEqual([{ state: 'starting' }, { state: 'ready' }])
    expect(h.logs.some((line) => line.includes('LEXI_READY port=4321'))).toBe(true)
  })

  it('reassembles a ready line that arrives in pieces (and with CRLF)', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.say('LEXI_REA')
    await flush()
    expect(h.manager.getStatus().state).toBe('starting')
    child.say('DY port=4321\r\n')
    await expect(result).resolves.toEqual({ state: 'ready' })
  })

  it('adopts the port the engine reports when it differs', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.say('LEXI_READY port=5555\n')
    await result
    expect(h.manager.getConnection()?.apiBaseUrl).toBe('http://127.0.0.1:5555')
  })

  it('falls back to polling /api/health when the ready line never comes', async () => {
    const h = harness()
    h.fetch.mockRejectedValueOnce(new Error('ECONNREFUSED')).mockResolvedValueOnce({ ok: false })
    h.fetch.mockResolvedValue({ ok: true })
    const { result } = await startEngine(h)

    await h.timers.advance(500)
    expect(h.manager.getStatus().state).toBe('starting')
    await h.timers.advance(500)
    expect(h.manager.getStatus().state).toBe('starting')
    await h.timers.advance(500)

    await expect(result).resolves.toEqual({ state: 'ready' })
    expect(h.fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:4321/api/health',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('stops polling once the ready line wins', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.say('LEXI_READY port=4321\n')
    await result
    await h.timers.advance(5_000)
    expect(h.fetch).not.toHaveBeenCalled()
    expect(h.timers.pending).toBe(0)
  })

  it('fails with the stderr tail when the engine exits before it is ready', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.complain('Traceback (most recent call last):\nModuleNotFoundError: no module named x\n')
    await flush()
    child.exit(1)
    await h.timers.advance(100)

    const status = await result
    expect(status).toMatchObject({
      state: 'failed',
      message: 'The engine exited before it was ready (code 1).',
    })
    expect(status.state === 'failed' && status.details).toContain('ModuleNotFoundError')
    expect(h.timers.pending).toBe(0)
  })

  it('reports the signal when the engine is killed before it is ready', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.exit(null, 'SIGSEGV')
    await h.timers.advance(100)
    expect(await result).toMatchObject({ message: expect.stringContaining('signal SIGSEGV') })
  })

  it('fails when the command cannot be spawned (async error event)', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.emit('error', new Error('spawn uv ENOENT'))
    expect(await result).toMatchObject({
      state: 'failed',
      message: 'Could not start the engine: spawn uv ENOENT',
    })
  })

  it('fails when spawn throws synchronously', async () => {
    const h = harness({
      spawn: () => {
        throw new Error('EACCES')
      },
    })
    const status = await h.manager.start()
    expect(status).toMatchObject({ state: 'failed', message: 'Could not start the engine: EACCES' })
  })

  it('fails when no port can be found', async () => {
    const h = harness({
      findFreePort: async () => {
        throw new Error('no ports')
      },
    })
    expect(await h.manager.start()).toMatchObject({
      state: 'failed',
      message: 'Could not start the engine: no ports',
    })
  })

  it('fails and kills the engine after 30 seconds without readiness', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.complain('still importing...\n')

    await h.timers.advance(29_900)
    expect(h.manager.getStatus().state).toBe('starting')
    await h.timers.advance(200)

    const status = await result
    expect(status).toMatchObject({
      state: 'failed',
      message: 'The engine did not become ready within 30 seconds.',
      details: 'still importing...',
    })
    expect(child.kill).toHaveBeenCalledWith('SIGTERM')
    // The kill we asked for must not overwrite the timeout failure.
    await h.timers.advance(1_000)
    expect(h.manager.getStatus()).toEqual(status)
  })

  it('fails when the engine dies after it was ready', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.say('LEXI_READY port=4321\n')
    await result

    child.exit(2)
    await h.timers.advance(100)
    expect(h.manager.getStatus()).toMatchObject({
      state: 'failed',
      message: 'The engine stopped unexpectedly (code 2).',
    })
  })

  it('does not break when a status listener throws', async () => {
    const h = harness()
    h.manager.onStatus(() => {
      throw new Error('boom')
    })
    const { result, child } = await startEngine(h)
    child.say('LEXI_READY port=4321\n')
    await expect(result).resolves.toEqual({ state: 'ready' })
    expect(h.logs.some((line) => line.includes('status listener failed: boom'))).toBe(true)
  })

  it('stops notifying unsubscribed listeners', async () => {
    const h = harness()
    const listener = vi.fn()
    const unsubscribe = h.manager.onStatus(listener)
    unsubscribe()
    await startEngine(h)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('EngineManager stop and restart', () => {
  it('asks a POSIX engine to exit: closes stdin and sends SIGTERM', async () => {
    const h = harness({ platform: 'linux' })
    const { result, child } = await startEngine(h)
    child.say('LEXI_READY port=4321\n')
    await result

    await h.manager.stop()
    expect(child.stdin.end).toHaveBeenCalled()
    expect(child.kill).toHaveBeenCalledWith('SIGTERM')
    expect(h.spawn).toHaveBeenCalledTimes(1) // no taskkill off Windows
    // An intentional stop is not a failure.
    await h.timers.advance(1_000)
    expect(h.manager.getStatus()).toEqual({ state: 'ready' })
    expect(h.timers.pending).toBe(0)
  })

  it('escalates to SIGKILL when the engine ignores SIGTERM', async () => {
    const h = harness({ platform: 'darwin', killGraceMs: 3_000 })
    const { child } = await startEngine(h)
    child.diesOnKill = false

    const stopping = h.manager.stop()
    await flush()
    expect(child.killed).toEqual(['SIGTERM'])
    await h.timers.advance(3_000)
    await stopping
    expect(child.killed).toEqual(['SIGTERM', 'SIGKILL'])
  })

  it('kills the whole process tree with taskkill on Windows', async () => {
    const h = harness({ platform: 'win32' })
    const { child } = await startEngine(h)

    const stopping = h.manager.stop()
    await flush()
    const call = h.spawn.mock.calls.find(([command]) => command === 'taskkill')!
    expect(call[1]).toEqual(['/pid', '4242', '/T', '/F'])
    expect((call[2] as SpawnOptions).windowsHide).toBe(true)
    expect(child.kill).not.toHaveBeenCalled()

    child.exit(1)
    await stopping
  })

  it('falls back to child.kill() when taskkill itself cannot run', async () => {
    const killer = new EventEmitter()
    const children: FakeChild[] = []
    const h = harness({
      platform: 'win32',
      spawn: (command) => {
        if (command === 'taskkill') return killer as unknown as ChildProcess
        const child = new FakeChild()
        children.push(child)
        return child as unknown as ChildProcess
      },
    })
    void h.manager.start()
    await flush()
    const stopping = h.manager.stop()
    killer.emit('error', new Error('taskkill missing'))
    await stopping
    expect(children[0]!.kill).toHaveBeenCalled()
  })

  it('uses child.kill() on Windows when the pid is unknown', async () => {
    const h = harness({ platform: 'win32' })
    const { child } = await startEngine(h)
    ;(child as { pid?: number }).pid = undefined
    await h.manager.stop()
    expect(child.kill).toHaveBeenCalled()
    expect(h.spawn.mock.calls.some(([command]) => command === 'taskkill')).toBe(false)
  })

  it('does not hang forever on a process that cannot be killed', async () => {
    const h = harness({ platform: 'win32', killGraceMs: 1_000 })
    const { child } = await startEngine(h)
    child.diesOnKill = false
    const stopping = h.manager.stop()
    await flush()
    await h.timers.advance(3_100)
    await expect(stopping).resolves.toBeUndefined()
  })

  it('is safe to stop when nothing is running, and twice in a row', async () => {
    const h = harness()
    await expect(h.manager.stop()).resolves.toBeUndefined()
    await startEngine(h)
    await h.manager.stop()
    await expect(h.manager.stop()).resolves.toBeUndefined()
  })

  it('restarts with a fresh process but the same port and token', async () => {
    const h = harness()
    const first = await startEngine(h)
    first.child.say('LEXI_READY port=4321\n')
    await first.result

    const restarting = h.manager.restart()
    await flush()
    expect(first.child.kill).toHaveBeenCalledWith('SIGTERM')
    const second = h.children[1]!
    expect(second).toBeDefined()
    second.say('LEXI_READY port=4321\n')

    await expect(restarting).resolves.toEqual({ state: 'ready' })
    expect(h.statuses.map((s) => s.state)).toEqual(['starting', 'ready', 'starting', 'ready'])
    expect((h.spawn.mock.calls[1]![2] as SpawnOptions).env).toMatchObject({
      LEXI_PORT: '4321',
      LEXI_API_TOKEN: 'test-token',
    })
  })

  it('can restart after a failure and clears the old stderr tail', async () => {
    const h = harness()
    const first = await startEngine(h)
    first.child.complain('first failure\n')
    await flush()
    first.child.exit(1)
    await h.timers.advance(100)
    expect((await first.result).state).toBe('failed')

    const restarting = h.manager.restart()
    await flush()
    const second = h.children[1]!
    second.complain('second failure\n')
    await flush()
    second.exit(1)
    await h.timers.advance(100)
    const status = await restarting
    expect(status).toMatchObject({ state: 'failed', details: 'second failure' })
  })

  it('keeps only the last lines of stderr', async () => {
    const h = harness()
    const { result, child } = await startEngine(h)
    child.complain(Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n') + '\n')
    await flush()
    child.exit(1)
    await h.timers.advance(100)
    const status = await result
    const lines = status.state === 'failed' ? status.details.split('\n') : []
    expect(lines).toHaveLength(60)
    expect(lines.at(-1)).toBe('line 99')
  })
})
