import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import { rendererConfig } from './vite.config'

const here = import.meta.dirname

export default defineConfig({
  test: {
    projects: [
      {
        ...rendererConfig,
        test: {
          name: 'renderer',
          root: resolve(here, 'src/renderer'),
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['./src/test/setup.ts'],
          css: false,
        },
      },
      {
        test: {
          name: 'main',
          root: here,
          environment: 'node',
          include: ['src/main/**/*.test.ts', 'src/preload/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reportsDirectory: resolve(here, 'coverage'),
      include: ['src/renderer/src/**/*.{ts,tsx}', 'src/main/**/*.ts'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        '**/test/**',
        '**/boards/**',
        '**/fixtures.ts',
        'src/renderer/src/main.tsx',
        'src/main/index.ts',
      ],
      thresholds: { lines: 70, statements: 70, functions: 70, branches: 60 },
    },
  },
})
