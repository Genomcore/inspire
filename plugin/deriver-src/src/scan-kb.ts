import { resolve } from 'node:path'

import { scanKb } from '@/kb/scan-kb'

const project = process.argv[2]
if (project === undefined) throw new Error('Usage: bun run scan-kb PROJECT_ROOT')
console.log(JSON.stringify(await scanKb(resolve(project)), null, 2))
