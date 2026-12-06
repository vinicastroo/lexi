import { defineConfig } from 'electron-vite'
import { rendererConfig } from './vite.config'

export default defineConfig({
  main: {},
  preload: {},
  renderer: rendererConfig,
})
