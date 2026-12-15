import { readFileSync } from 'node:fs'
import { mergeConfig } from 'vite'
import base from './vite.config.ts'

const https = {
  key: readFileSync(new URL('./.local-https/key.pem', import.meta.url)),
  cert: readFileSync(new URL('./.local-https/cert.pem', import.meta.url)),
}

export default mergeConfig(base, {
  server: { port: 7173, https },
  preview: { port: 7175, https },
})
