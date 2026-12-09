import { deriveContract } from '@/contracts/derive-contract'
import { DerivationError } from '@/errors/derivation-error'
import type { UnitKind } from '@/types/unit-kind'

function main(args: string[]): void {
  const usage = 'Usage: bun run derive <entity|action|screen|component|pattern|layout|bundle|process|store> <id> | --file <path>'
  const kind = args[0]
  if (kind === undefined || !['entity', 'action', 'screen', 'component', 'pattern', 'layout', 'bundle', 'process', 'store'].includes(kind)) throw new DerivationError(2, usage)
  const byFile = args[1] === '--file' || args[1]?.startsWith('--file=') === true
  let target = args[1]
  if (args[1] === '--file') target = args[2]
  else if (byFile) target = args[1]?.slice('--file='.length)
  if (!target || target.startsWith('-') || args.length !== (args[1] === '--file' ? 3 : 2)) throw new DerivationError(2, usage)
  const contract = deriveContract(process.cwd(), kind as UnitKind, target, byFile)
  console.log(JSON.stringify(contract, null, 2))
  if (contract.refused) {
    for (const refusal of contract.refused) console.error(`${refusal.target}: ${refusal.message}\n  remedy: ${refusal.remedy}`)
    process.exitCode = 4
  }
}

try { main(process.argv.slice(2)) } catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = error instanceof DerivationError ? error.exitCode : 1
}
