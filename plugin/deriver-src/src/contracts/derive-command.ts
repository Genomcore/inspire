import { fileURLToPath } from 'node:url'

export const deriveCommand: readonly string[] = [
  process.execPath,
  `--config=${fileURLToPath(new URL('../../bunfig.toml', import.meta.url))}`,
  '--no-env-file',
  fileURLToPath(new URL('../derive.ts', import.meta.url)),
]
