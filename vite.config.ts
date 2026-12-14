import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    // Calcite's theme uses CSS light-dark(); keep it as is rather than lowering it for older browsers.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    chunkSizeWarningLimit: 4096,
  },
  test: {
    include: ['src/**/*.test.ts'],
    reporters: ['default', ['junit', { outputFile: 'test-results/unit.xml' }]],
  },
})
