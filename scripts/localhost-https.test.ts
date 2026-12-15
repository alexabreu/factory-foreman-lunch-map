import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { localhostHttps } from './localhost-https.ts'

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }))

function tempFiles() {
  const directory = mkdtempSync(join(tmpdir(), 'lunch-map-'))
  onTestFinished(() => {
    vi.resetAllMocks()
    rmSync(directory, { recursive: true, force: true })
  })
  return { directory, key: join(directory, 'key.pem'), cert: join(directory, 'cert.pem') }
}

it('creates the localhost pair once, without installing a trust root', () => {
  const { directory, key, cert } = tempFiles()
  vi.mocked(execFileSync).mockImplementation(() => {
    writeFileSync(key, 'key')
    writeFileSync(cert, 'certificate')
    return Buffer.alloc(0)
  })

  const pair = localhostHttps(directory)
  expect(pair.key.toString()).toBe('key')
  expect(pair.cert.toString()).toBe('certificate')
  expect(localhostHttps(directory)).toEqual(pair)
  expect(execFileSync).toHaveBeenCalledOnce()
  expect(execFileSync).toHaveBeenCalledWith(
    'mkcert', ['-key-file', key, '-cert-file', cert, 'localhost'], { stdio: 'inherit' },
  )
})

it('explains how to proceed when mkcert is missing', () => {
  const { directory } = tempFiles()
  vi.mocked(execFileSync).mockImplementation(() => {
    throw new Error('ENOENT')
  })
  expect(() => localhostHttps(directory)).toThrow(/mkcert.*pnpm dev --mode test/)
})

it('leaves an incomplete pair untouched', () => {
  const { directory, key } = tempFiles()
  writeFileSync(key, 'existing key')
  expect(() => localhostHttps(directory)).toThrow('Incomplete HTTPS pair')
  expect(readFileSync(key, 'utf8')).toBe('existing key')
  expect(execFileSync).not.toHaveBeenCalled()
})
