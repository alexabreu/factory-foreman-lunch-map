import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Create only the localhost certificate. Trusting a CA is a separate, manual decision. */
export function localhostHttps(directory = '.local-https') {
  const key = join(directory, 'key.pem')
  const cert = join(directory, 'cert.pem')
  const hasKey = existsSync(key)
  if (hasKey !== existsSync(cert)) {
    throw new Error(
      `Incomplete HTTPS pair. Restore both files in ${directory} or move the folder aside and rerun pnpm dev.`,
    )
  }
  if (!hasKey) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    try {
      execFileSync('mkcert', ['-key-file', key, '-cert-file', cert, 'localhost'], { stdio: 'inherit' })
    } catch (cause) {
      throw new Error(
        'Could not create the localhost certificate. On macOS, install mkcert with "brew install mkcert". ' +
        'See the README for trust setup, or run pnpm dev --mode test.',
        { cause },
      )
    }
  }
  return { key: readFileSync(key), cert: readFileSync(cert) }
}
