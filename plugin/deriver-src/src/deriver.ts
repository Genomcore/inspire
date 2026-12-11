import { runDerive } from '@/run-derive'
import { runScanKb } from '@/run-scan-kb'

const [command, ...args] = process.argv.slice(2)

if (command === 'derive') {
  runDerive(args)
} else if (command === 'scan-kb') {
  await runScanKb(args)
} else {
  console.error('Usage: deriver derive <kind> <id> | derive <kind> --file <path> | scan-kb PROJECT_ROOT')
  process.exitCode = 2
}
