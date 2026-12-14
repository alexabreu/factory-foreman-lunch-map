import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

// 4173 by default, as factory-foreman's preview expects; E2E_PORT moves it when 4173 is taken.
// The tests always start their own test-mode server, never one that already answers on the port.
const PORT = Number(process.env.E2E_PORT ?? 4173)
const URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['junit', { outputFile: 'test-results/e2e.xml' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: URL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    launchOptions: {
      // Software WebGL for the map in headless Chromium, with or without a GPU.
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: `pnpm exec vite build --mode test && pnpm exec vite preview --mode test --port ${PORT} --strictPort`,
    url: URL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
