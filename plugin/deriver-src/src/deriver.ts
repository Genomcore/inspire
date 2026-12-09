import { runDerive } from '@/run-derive'
import { runLinks } from '@/run-links'
import { runScanKb } from '@/run-scan-kb'

const [command, ...args] = process.argv.slice(2)

if (command === 'derive') {
  runDerive(args)
} else if (command === 'scan-kb') {
  await runScanKb(args)
} else if (command === 'links') {
  runLinks(args)
} else {
  console.error('Usage: deriver derive <kind> <id> | derive <kind> --file <path> | scan-kb PROJECT_ROOT | links <file> [wiki]')
  process.exitCode = 2
}
