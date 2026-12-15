import { runDerive } from '@/run-derive'
import { runLinks } from '@/run-links'
import { runProject } from '@/run-project'
import { runRefusals } from '@/run-refusals'
import { runRemap } from '@/run-remap'
import { runScanKb } from '@/run-scan-kb'

const [command, ...args] = process.argv.slice(2)

if (command === 'derive') {
  runDerive(args)
} else if (command === 'scan-kb') {
  await runScanKb(args)
} else if (command === 'links') {
  runLinks(args)
} else if (command === 'refusals') {
  runRefusals(args)
} else if (command === 'remap') {
  runRemap(args)
} else if (command === 'project') {
  runProject(args)
} else {
  console.error('Usage: deriver derive <kind> <id> | derive <kind> --file <path> | scan-kb PROJECT_ROOT | links <file> [wiki] | refusals [SCOPE] | remap reading|bound-actions|binding-candidates … | project frontier|layer-profiles|stack|wikilinks|link-problems|documents|feature|features|stack-skills …')
  process.exitCode = 2
}
