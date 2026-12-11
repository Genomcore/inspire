import { deriveContract } from '@/contracts/derive-contract'
import { frontmatterError } from '@/contracts/frontmatter-error'
import type { UnitRefusal } from '@/interfaces/unit-refusal'
import { readKbRoots } from '@/kb/read-kb-roots'
import { findFrontier } from '@/planner/find-frontier'

export function listRefusals(repoRoot: string, scope: string, env: Record<string, string | undefined> = process.env): UnitRefusal[] {
  const { specRoot } = readKbRoots(env)
  const within = scope.replace(/\/+$/, '')
  const refusals: UnitRefusal[] = []
  for (const { kind, path } of findFrontier(repoRoot, specRoot, false)) {
    if (within !== '' && path !== within && !path.startsWith(`${within}/`)) continue
    try {
      const contract = deriveContract(repoRoot, kind, path, true, env)
      const { id, lifecycle } = contract.unit
      const refused = contract.refused ?? []
      const unreadable = refused.length === 0 ? '' : frontmatterError(repoRoot, path)
      for (const refusal of refused) {
        refusals.push({ path, kind, id, lifecycle, frontmatter_error: unreadable, class: refusal.class, target: refusal.target, message: refusal.message, remedy: refusal.remedy })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      refusals.push({ path, kind, id: '', lifecycle: '', frontmatter_error: '', class: '', target: path, message, remedy: '' })
    }
  }
  return refusals
}
