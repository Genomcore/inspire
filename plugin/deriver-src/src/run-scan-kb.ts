import { resolve } from 'node:path'

import { scanKb } from '@/kb/scan-kb'

export async function runScanKb(args: readonly string[]): Promise<void> {
  const project = args[0]
  if (project === undefined) throw new Error('Usage: scan-kb PROJECT_ROOT')
  console.log(JSON.stringify(await scanKb(resolve(project)), null, 2))
}
