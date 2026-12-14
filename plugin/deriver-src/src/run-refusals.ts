import { listRefusals } from '@/contracts/list-refusals'

export function runRefusals(args: readonly string[]): void {
  const lines = listRefusals(process.cwd(), args[0] ?? '').map((refusal) => `${JSON.stringify(refusal)}\n`)
  process.stdout.write(lines.join(''))
}
