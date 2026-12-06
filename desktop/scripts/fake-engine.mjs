/* global process, console */
// A tiny stand-in for the Python engine, for development and the Electron smoke test.
// Use it with:  LEXI_BACKEND_CMD="node scripts/fake-engine.mjs"
// It honours the engine's environment contract (docs/PLAN.md §4): LEXI_PORT, LEXI_API_TOKEN,
// LEXI_CORS_ORIGINS and LEXI_WATCH_STDIN, prints `LEXI_READY port=<port>` and serves /api/health.
//
// FAKE_ENGINE_MODE: ok (default) | slow (starts after 3 s) | silent (no ready line) | crash
import { createServer } from 'node:http'

const port = Number(process.env.LEXI_PORT ?? 8765)
const token = process.env.LEXI_API_TOKEN
const origins = (process.env.LEXI_CORS_ORIGINS ?? '').split(',').filter(Boolean)
const mode = process.env.FAKE_ENGINE_MODE ?? 'ok'

if (mode === 'crash') {
  console.error('Traceback (most recent call last):\n  fake engine crashed on purpose')
  process.exit(3)
}

const server = createServer((req, res) => {
  const origin = req.headers.origin
  if (origin && origins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end()
    return
  }
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  const authorized = !token || req.headers.authorization === `Bearer ${token}`
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', version: 'fake' }))
  } else if (!authorized) {
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ detail: { code: 'unauthorized', message: 'Missing or bad token.' } }))
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ detail: { code: 'not_found', message: 'No such route.' } }))
  }
})

const listen = () =>
  server.listen(port, '127.0.0.1', () => {
    // `silent` never prints the ready line, so the manager must fall back to polling /api/health.
    if (mode !== 'silent') console.log(`LEXI_READY port=${port}`)
  })
if (mode === 'slow') setTimeout(listen, 3000)
else listen()

if (process.env.LEXI_WATCH_STDIN === '1') {
  process.stdin.resume()
  process.stdin.on('end', () => process.exit(0))
  process.stdin.on('close', () => process.exit(0))
}
process.on('SIGTERM', () => process.exit(0))
