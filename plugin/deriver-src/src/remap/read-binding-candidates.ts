import { bindingClaimParts } from '@/contracts/binding-claim-parts'
import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import { legacyBindingClaimParts } from '@/contracts/legacy-binding-claim-parts'
import { MarkdownDocument } from '@/contracts/markdown-document'
import { normalizeText } from '@/contracts/normalize-text'
import { readBindingRule } from '@/contracts/read-binding-rule'
import type { BindingCandidates } from '@/interfaces/binding-candidates'
import type { BindingClaim } from '@/interfaces/binding-claim'
import type { BindingVersion } from '@/interfaces/binding-version'
import { readKbRoots } from '@/kb/read-kb-roots'
import { deriveBoundActions } from '@/remap/derive-bound-actions'

export function readBindingCandidates(repoRoot: string, sources: readonly string[], paths: ReadonlySet<string> | undefined, env: Record<string, string | undefined> = process.env): BindingCandidates {
  const { kbRoot, specRoot } = readKbRoots(env)
  const actions = deriveBoundActions(repoRoot, specRoot, { ...env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }, paths)
  const versions = new Map<string, BindingVersion>()
  for (const source of sources) {
    const doc = new MarkdownDocument(source)
    const text = doc.section('Bindings').join('\n')
    if (normalizeText(text) === '' || versions.has(text)) continue
    versions.set(text, { text, rule: readBindingRule(doc) })
  }
  const claims: BindingCandidates['claims'] = []
  for (const action of actions) {
    for (const [claimId, current] of action.fingerprints) {
      const suffix = claimId.slice(action.id.length + 1)
      claims.push({
        claimId,
        current,
        versions: [...versions.values()].map((version) => ({
          legacy: fingerprintOf(legacyBindingClaimParts(action.action, version.text), suffix),
          rule: fingerprintOf(bindingClaimParts(action.action, version.rule), suffix),
        })),
      })
    }
  }
  return { profile: actions[0]?.profile ?? '', versions: versions.size, claims }
}

function fingerprintOf(claims: readonly BindingClaim[], suffix: string): string | null {
  const claim = claims.find((candidate) => candidate.suffix === suffix)
  return claim === undefined ? null : fingerprintPayload(claim.parts)
}
