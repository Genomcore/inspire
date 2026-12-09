import { bundleTypeProblem } from '@/contracts/bundle-type-problem'
import type { DerivationContext } from '@/contracts/derivation-context'
import type { ApiBundleScan } from '@/interfaces/api-bundle-scan'
import { bundleType } from '@/kb/bundle-type'

export function scanApiBundles(context: DerivationContext): ApiBundleScan {
  const scan: ApiBundleScan = { listed: false, apiBundles: 0, problems: [] }
  const bundles = context.candidates.filter((candidate) => candidate.kind === 'bundle').map((candidate) => candidate.path)
  for (const path of bundles) {
    const problem = bundleTypeProblem(context, path)
    if (problem !== null) {
      scan.problems.push({ path, message: problem })
      continue
    }
    if (bundleType(path) !== 'api') continue
    scan.apiBundles += 1
    if (!scan.listed) scan.listed = listsUnit(context, path)
  }
  return scan
}

function listsUnit(context: DerivationContext, path: string): boolean {
  const unitId = context.unit.id
  for (const entry of context.read(path).bullets('Actions')) {
    for (const { target: id } of context.links(entry, path)) {
      if (!id) continue
      if (id.includes('.') ? id === unitId : unitId.startsWith(`${id}.`)) return true
    }
  }
  return false
}
