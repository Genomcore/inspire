import { DerivationContext } from '@/contracts/derivation-context'
import { deriveContent } from '@/contracts/derive-content'
import type { BoundAction } from '@/interfaces/bound-action'
import { findFrontier } from '@/planner/find-frontier'

export function deriveBoundActions(repoRoot: string, specRoot: string, env: Record<string, string | undefined>, paths?: ReadonlySet<string>): BoundAction[] {
  const actions: BoundAction[] = []
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    if (candidate.kind !== 'action') continue
    if (paths !== undefined && !paths.has(candidate.path)) continue
    const context = new DerivationContext(repoRoot, candidate.kind, candidate.path, true, env)
    deriveContent(context)
    if (context.binding === undefined) continue
    const fingerprints = new Map<string, string>()
    for (const claim of context.claims) {
      if (claim.id.startsWith(`${context.unit.id}/binding/`)) fingerprints.set(claim.id, claim.fingerprint)
    }
    actions.push({ id: context.unit.id, action: context.binding.action, profile: context.binding.profile, fingerprints })
  }
  return actions
}
