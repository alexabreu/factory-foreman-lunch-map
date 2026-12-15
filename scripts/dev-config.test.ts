import { resolveConfig } from 'vite'
import { expect, it, vi } from 'vitest'
import config from '../vite.config.ts'
import { localhostHttps } from './localhost-https.ts'

vi.mock('./localhost-https.ts', () => ({ localhostHttps: vi.fn(() => ({ key: 'key', cert: 'cert' })) }))

it('serves live development on the registered HTTPS port and honors a second port', async () => {
  const options = { ...config, configFile: false, envDir: false, mode: 'development' } as const
  const live = await resolveConfig(options, 'serve')
  expect(live.server).toMatchObject({ port: 7173, strictPort: true, https: { key: 'key', cert: 'cert' } })
  const second = await resolveConfig({ ...options, server: { ...config.server, port: 7174 } }, 'serve')
  expect(second.server.port).toBe(7174)
})

it('keeps the test server, preview and builds independent of local certificates', async () => {
  vi.mocked(localhostHttps).mockClear()
  const options = { ...config, configFile: false, envDir: false, mode: 'test' } as const
  const test = await resolveConfig(options, 'serve')
  expect(test.server.https).toBeFalsy()
  expect(test.server.port).toBe(5173)
  expect(test.preview.port).toBe(4173)
  await resolveConfig({ ...options, mode: 'production' }, 'build')
  await resolveConfig({ ...options, mode: 'development' }, 'serve', undefined, undefined, true)
  expect(localhostHttps).not.toHaveBeenCalled()
})
