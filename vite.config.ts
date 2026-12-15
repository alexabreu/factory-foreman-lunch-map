import { defineConfig } from 'vitest/config'
import { localhostHttps } from './scripts/localhost-https.ts'

export default defineConfig({
  plugins: [
    {
      name: 'localhost-https',
      apply: 'serve',
      config({ server }, { mode, isPreview }) {
        if (mode !== 'development' || isPreview || server?.https) return
        return { server: { port: server?.port ?? 7173, https: localhostHttps() } }
      },
    },
  ],
  server: { strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    // Calcite's theme uses CSS light-dark(); keep it as is rather than lowering it for older browsers.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    chunkSizeWarningLimit: 4096,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    reporters: ['default', ['junit', { outputFile: 'test-results/unit.xml' }]],
  },
})
