import { spawn as nodeSpawn, type ChildProcess, type SpawnOptions } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import net from 'node:net'
import path from 'node:path'
import type { EngineStatus } from '../preload/index.d'

export type { EngineStatus }

export interface EngineConnection {
  apiBaseUrl: string
  apiToken: string
}

export interface EngineCommand {
  command: string
  args: string[]
  cwd?: string
}

/** The slice of `child_process.spawn` the manager uses (injectable for tests). */
export type SpawnFn = (command: string, args: string[], options: SpawnOptions) => ChildProcess

export type FetchFn = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{ ok: boolean }>

export interface TimerApi {
  setTimeout(callback: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export interface EngineOptions {
  /** `app.getPath('userData')`: the engine's data dir and the log folder live here. */
  userDataDir: string
  isPackaged: boolean
  /** `process.resourcesPath`, where electron-builder puts `extraResources` (packaged only). */
  resourcesPath: string
  /** The repository's `backend/` folder, used by the dev command (unpackaged only). */
  backendDir: string
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  spawn?: SpawnFn
  findFreePort?: () => Promise<number>
  fetch?: FetchFn
  timers?: TimerApi
  /** Receives one line of engine output or lifecycle info; defaults to a no-op. */
  log?: (line: string) => void
  randomToken?: () => string
  readyTimeoutMs?: number
  pollIntervalMs?: number
  /** Grace period between asking the engine to exit and force-killing it (non-Windows). */
  killGraceMs?: number
}

export const DEFAULT_READY_TIMEOUT_MS = 30_000
export const DEFAULT_POLL_INTERVAL_MS = 500
export const DEFAULT_KILL_GRACE_MS = 3_000
export const CORS_ORIGINS = 'app://lexi,http://localhost:5173'
const READY_PATTERN = /^LEXI_READY port=(\d+)\s*$/
const STDERR_TAIL_LINES = 60
const STDERR_DRAIN_MS = 50

export const defaultTimers: TimerApi = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as NodeJS.Timeout),
}

/** Asks the OS for a free TCP port on the loopback interface. */
export function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => (port > 0 ? resolve(port) : reject(new Error('No free port found'))))
    })
  })
}

/** 32 random bytes as base64url (43 characters). */
export function generateToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Splits a command line into arguments, honouring single and double quotes (no shell involved). */
export function parseCommandLine(line: string): string[] {
  const args: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let inToken = false
  for (const char of line) {
    if (quote) {
      if (char === quote) quote = null
      else current += char
    } else if (char === '"' || char === "'") {
      quote = char
      inToken = true
    } else if (/\s/.test(char)) {
      if (inToken) {
        args.push(current)
        current = ''
        inToken = false
      }
    } else {
      current += char
      inToken = true
    }
  }
  if (inToken) args.push(current)
  return args
}

/**
 * Which command starts the engine (docs/PLAN.md §4):
 * `LEXI_BACKEND_CMD` > packaged PyInstaller binary > `uv run` against the repo's backend.
 */
export function resolveEngineCommand(
  options: Pick<EngineOptions, 'isPackaged' | 'resourcesPath' | 'backendDir' | 'env' | 'platform'>,
): EngineCommand {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const override = env.LEXI_BACKEND_CMD?.trim()
  if (override) {
    const [command, ...args] = parseCommandLine(override)
    if (command) return { command, args, cwd: options.isPackaged ? undefined : options.backendDir }
  }
  if (options.isPackaged) {
    const dir = path.join(options.resourcesPath, 'backend', 'lexi-backend')
    const exe = platform === 'win32' ? 'lexi-backend.exe' : 'lexi-backend'
    return { command: path.join(dir, exe), args: [], cwd: dir }
  }
  return {
    command: platform === 'win32' ? 'uv.exe' : 'uv',
    args: ['run', '--project', options.backendDir, 'python', '-m', 'lexi_api'],
    cwd: options.backendDir,
  }
}

type StatusListener = (status: EngineStatus) => void

/**
 * Owns the Python engine process: spawn, readiness, restart and shutdown.
 * Everything with side effects is injectable so the lifecycle is unit tested with a fake child.
 */
export class EngineManager {
  private readonly o: Required<
    Pick<
      EngineOptions,
      'platform' | 'env' | 'spawn' | 'findFreePort' | 'timers' | 'log' | 'randomToken'
    >
  > &
    EngineOptions
  private readonly fetchFn: FetchFn
  private readonly listeners = new Set<StatusListener>()
  private status: EngineStatus = { state: 'starting' }
  private connection: EngineConnection | null = null
  private port = 0
  private token = ''
  private resolveConnection!: (connection: EngineConnection) => void
  private readonly connectionPromise: Promise<EngineConnection>
  private child: ChildProcess | null = null
  private generation = 0
  private stderrTail: string[] = []
  private exited: Promise<void> = Promise.resolve()

  constructor(options: EngineOptions) {
    this.o = {
      ...options,
      platform: options.platform ?? process.platform,
      env: options.env ?? process.env,
      spawn:
        options.spawn ?? ((command, args, spawnOptions) => nodeSpawn(command, args, spawnOptions)),
      findFreePort: options.findFreePort ?? findFreePort,
      timers: options.timers ?? defaultTimers,
      log: options.log ?? (() => undefined),
      randomToken: options.randomToken ?? generateToken,
    }
    this.fetchFn = options.fetch ?? ((url, init) => fetch(url, init))
    this.connectionPromise = new Promise((resolve) => {
      this.resolveConnection = resolve
    })
  }

  getStatus(): EngineStatus {
    return this.status
  }

  getConnection(): EngineConnection | null {
    return this.connection
  }

  /** Resolves once the port and token are chosen (the engine may still be starting). */
  whenConfigured(): Promise<EngineConnection> {
    return this.connectionPromise
  }

  onStatus(listener: StatusListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Starts the engine. Resolves with the final status (`ready` or `failed`); never rejects. */
  async start(): Promise<EngineStatus> {
    const generation = ++this.generation
    this.stderrTail = []
    this.setStatus({ state: 'starting' })

    try {
      if (!this.connection) {
        this.port = await this.o.findFreePort()
        this.token = this.o.randomToken()
        this.connection = { apiBaseUrl: `http://127.0.0.1:${this.port}`, apiToken: this.token }
        this.resolveConnection(this.connection)
      }
      if (generation !== this.generation) return this.status
      return await this.launch(generation)
    } catch (error) {
      return this.fail(generation, `Could not start the engine: ${errorMessage(error)}`)
    }
  }

  async restart(): Promise<EngineStatus> {
    await this.stop()
    return this.start()
  }

  /** Stops the engine (the whole process tree on Windows). Safe to call repeatedly. */
  async stop(): Promise<void> {
    this.generation++
    const child = this.child
    if (!child) return
    this.child = null
    this.o.log('[main] stopping engine')

    const exited = this.exited
    const grace = this.o.killGraceMs ?? DEFAULT_KILL_GRACE_MS
    let escalate: unknown
    if (this.o.platform === 'win32') {
      this.killWindowsTree(child)
    } else {
      child.stdin?.end()
      child.kill('SIGTERM')
      escalate = this.o.timers.setTimeout(() => {
        this.o.log('[main] engine ignored SIGTERM, sending SIGKILL')
        child.kill('SIGKILL')
      }, grace)
    }
    // Never block quitting on a process that refuses to die.
    let giveUp: unknown
    const gaveUp = new Promise<void>((resolve) => {
      giveUp = this.o.timers.setTimeout(resolve, grace + 2_000)
    })
    await Promise.race([exited, gaveUp])
    this.o.timers.clearTimeout(escalate)
    this.o.timers.clearTimeout(giveUp)
  }

  private killWindowsTree(child: ChildProcess): void {
    const pid = child.pid
    if (pid === undefined) {
      child.kill()
      return
    }
    try {
      const killer = this.o.spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      })
      killer.once('error', () => child.kill())
    } catch {
      child.kill()
    }
  }

  private launch(generation: number): Promise<EngineStatus> {
    const { command, args, cwd } = resolveEngineCommand(this.o)
    const env: NodeJS.ProcessEnv = {
      ...this.o.env,
      PYTHONUNBUFFERED: '1',
      PYTHONUTF8: '1',
      LEXI_PORT: String(this.port),
      LEXI_API_TOKEN: this.token,
      LEXI_DATA_DIR: this.o.userDataDir,
      LEXI_CORS_ORIGINS: CORS_ORIGINS,
      LEXI_WATCH_STDIN: '1',
      LEXI_ENV: this.o.isPackaged ? 'production' : 'development',
    }
    this.o.log(`[main] spawning engine: ${command} ${args.join(' ')} (port ${this.port})`)

    return new Promise<EngineStatus>((resolve) => {
      let settled = false
      const handles: { poll?: unknown; timeout?: unknown } = {}
      const finish = (status: EngineStatus) => {
        if (settled) return
        settled = true
        this.o.timers.clearTimeout(handles.poll)
        this.o.timers.clearTimeout(handles.timeout)
        resolve(status)
      }
      const markReady = (port?: number) => {
        if (settled || generation !== this.generation) return
        if (port !== undefined && port !== this.port) {
          this.o.log(`[main] engine reported port ${port}, expected ${this.port}`)
          this.port = port
          this.connection = { apiBaseUrl: `http://127.0.0.1:${port}`, apiToken: this.token }
        }
        this.o.log('[main] engine ready')
        this.setStatus({ state: 'ready' })
        finish(this.status)
      }
      const failNow = (message: string) => {
        if (generation !== this.generation) return finish(this.status)
        finish(this.fail(generation, message))
      }

      let child: ChildProcess
      try {
        child = this.o.spawn(command, args, {
          cwd,
          env,
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        })
      } catch (error) {
        failNow(`Could not start the engine: ${errorMessage(error)}`)
        return
      }
      this.child = child
      let exitResolve!: () => void
      this.exited = new Promise((r) => (exitResolve = r))

      // stdin stays open on purpose: the engine exits when it closes (parent death watchdog).
      child.stdin?.on('error', () => undefined)

      this.pipeLines(child.stdout, (line) => {
        this.o.log(`[engine] ${line}`)
        const match = READY_PATTERN.exec(line)
        if (match) markReady(Number(match[1]))
      })
      this.pipeLines(child.stderr, (line) => {
        this.o.log(`[engine:err] ${line}`)
        this.stderrTail.push(line)
        if (this.stderrTail.length > STDERR_TAIL_LINES) this.stderrTail.shift()
      })

      child.once('error', (error) => {
        exitResolve()
        if (this.child === child) this.child = null
        failNow(`Could not start the engine: ${errorMessage(error)}`)
      })
      child.once('exit', (code, signal) => {
        exitResolve()
        if (this.child === child) this.child = null
        if (generation !== this.generation) return finish(this.status) // stopped on purpose
        const how = signal ? `signal ${signal}` : `code ${String(code)}`
        const wasReady = this.status.state === 'ready'
        const message = wasReady
          ? `The engine stopped unexpectedly (${how}).`
          : `The engine exited before it was ready (${how}).`
        // Let the last stderr chunks arrive so the failure screen shows the real error.
        this.o.timers.setTimeout(() => failNow(message), STDERR_DRAIN_MS)
      })

      handles.timeout = this.o.timers.setTimeout(() => {
        if (settled) return
        this.o.log('[main] engine start timed out')
        const message = `The engine did not become ready within ${Math.round(
          (this.o.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS) / 1000,
        )} seconds.`
        failNow(message)
        void this.stop()
      }, this.o.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS)

      const interval = this.o.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS
      const poll = () => {
        handles.poll = this.o.timers.setTimeout(() => {
          if (settled) return
          void this.checkHealth().then((ok) => {
            if (settled) return
            if (ok) markReady()
            else poll()
          })
        }, interval)
      }
      poll()
    })
  }

  private async checkHealth(): Promise<boolean> {
    const controller = new AbortController()
    const abort = this.o.timers.setTimeout(() => controller.abort(), 1_000)
    try {
      const response = await this.fetchFn(`http://127.0.0.1:${this.port}/api/health`, {
        signal: controller.signal,
      })
      return response.ok
    } catch {
      return false
    } finally {
      this.o.timers.clearTimeout(abort)
    }
  }

  private pipeLines(
    stream: NodeJS.ReadableStream | null | undefined,
    onLine: (line: string) => void,
  ) {
    if (!stream) return
    let buffer = ''
    stream.on('data', (chunk: Buffer | string) => {
      buffer += chunk.toString()
      let index: number
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).replace(/\r$/, '')
        buffer = buffer.slice(index + 1)
        if (line) onLine(line)
      }
    })
    stream.on('end', () => {
      const rest = buffer.replace(/\r$/, '')
      buffer = ''
      if (rest) onLine(rest)
    })
  }

  private fail(generation: number, message: string): EngineStatus {
    if (generation !== this.generation) return this.status
    const failed: EngineStatus = {
      state: 'failed',
      message,
      details: this.stderrTail.join('\n'),
    }
    this.o.log(`[main] ${message}`)
    this.setStatus(failed)
    return failed
  }

  private setStatus(status: EngineStatus): void {
    this.status = status
    for (const listener of [...this.listeners]) {
      try {
        listener(status)
      } catch (error) {
        this.o.log(`[main] status listener failed: ${errorMessage(error)}`)
      }
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
