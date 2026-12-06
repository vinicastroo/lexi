import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

/**
 * End-to-end tests in browser-only mode: a real engine (FastAPI + SQLite in a
 * fresh temp folder) and the renderer served by Vite. No Electron needed.
 */
const enginePort = 8790
const webPort = 5190
const dataDir = process.env.LEXI_E2E_DATA_DIR ?? mkdtempSync(join(tmpdir(), 'lexi-e2e-'))
const chromePath = process.env.PLAYWRIGHT_CHROME_PATH

const baseEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
)

export default defineConfig({
  testDir: 'e2e',
  // One engine and one database: the specs run in order and build on each other.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    trace: 'retain-on-failure',
    launchOptions: chromePath ? { executablePath: chromePath } : undefined,
  },
  webServer: [
    {
      command: 'uv run python -m lexi_api',
      cwd: '../backend',
      url: `http://127.0.0.1:${enginePort}/api/health`,
      env: {
        ...baseEnv,
        LEXI_PORT: String(enginePort),
        LEXI_DATA_DIR: dataDir,
        LEXI_CORS_ORIGINS: `http://127.0.0.1:${webPort}`,
        LEXI_ENV: 'test',
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // A production build served by `vite preview`: closest to what Electron loads.
      command: `npx vite build --outDir ../../out/e2e --emptyOutDir && npx vite preview --outDir ../../out/e2e --port ${webPort}`,
      url: `http://127.0.0.1:${webPort}`,
      env: { ...baseEnv, VITE_API_URL: `http://127.0.0.1:${enginePort}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
