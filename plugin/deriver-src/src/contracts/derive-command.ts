import { fileURLToPath } from 'node:url'

const modulePath = fileURLToPath(import.meta.url)

function deriveEntry(): readonly string[] {
  if (modulePath.endsWith('/src/contracts/derive-command.ts')) return [fileURLToPath(new URL('../derive.ts', import.meta.url))]
  return [modulePath, 'derive']
}

export const deriveCommand: readonly string[] = [process.execPath, '--config=/dev/null', '--no-env-file', ...deriveEntry()]
