import { DerivationContext } from '@/contracts/derivation-context'
import { deriveContent } from '@/contracts/derive-content'
import type { ClaimPayload } from '@/interfaces/claim-payload'
import type { LinkReading } from '@/interfaces/link-reading'
import { findFrontier } from '@/planner/find-frontier'

export function deriveClaimPayloads(repoRoot: string, specRoot: string, env: Record<string, string | undefined>, reading: LinkReading): Map<string, ClaimPayload> {
  const payloads = new Map<string, ClaimPayload>()
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    const context = new DerivationContext(repoRoot, candidate.kind, candidate.path, true, env, reading)
    deriveContent(context)
    for (const claim of context.claims) payloads.set(claim.id, { fingerprint: claim.fingerprint, parts: context.payloads.get(claim.id) ?? [], path: candidate.path })
  }
  return payloads
}
