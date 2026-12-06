import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type UserConfig } from 'vite'

const here = import.meta.dirname

/**
 * Renderer config, shared by Electron (electron.vite.config.ts) and the
 * browser-only mode (`npm run web`) used for tests, e2e and the state gallery.
 */
export const rendererConfig: UserConfig = {
  root: resolve(here, 'src/renderer'),
  resolve: { alias: { '@': resolve(here, 'src/renderer/src') } },
  plugins: [react(), tailwindcss()],
  // Electron 45 ships a recent Chromium: keep modern CSS (light-dark()) native.
  build: { target: 'chrome128', cssTarget: 'chrome128' },
}

export default defineConfig({
  ...rendererConfig,
  envDir: here,
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4173, strictPort: true, host: '127.0.0.1' },
  build: {
    ...rendererConfig.build,
    outDir: resolve(here, 'out/web'),
    emptyOutDir: true,
  },
})
