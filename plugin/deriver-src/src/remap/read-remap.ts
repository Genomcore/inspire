import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { markdownReading } from '@/contracts/markdown-reading'
import type { ClaimPayload } from '@/interfaces/claim-payload'
import type { RemapReading } from '@/interfaces/remap-reading'
import { readKbRoots } from '@/kb/read-kb-roots'
import { readScreenIdMap } from '@/kb/read-screen-id-map'
import { conversionTextReading } from '@/remap/conversion-text-reading'
import { deriveBoundActions } from '@/remap/derive-bound-actions'
import { deriveClaimPayloads } from '@/remap/derive-claim-payloads'
import { deriveScreenClaims } from '@/remap/derive-screen-claims'
import { LinkResolver } from '@/remap/link-resolver'
import { planLinkRestamps } from '@/remap/plan-link-restamps'
import { preConversionReading } from '@/remap/pre-conversion-reading'
import { serializeBoundActions } from '@/remap/serialize-bound-actions'

export function readRemap(repoRoot: string, before: string | undefined, after: string | undefined, env: Record<string, string | undefined> = process.env): RemapReading {
  const { kbRoot, specRoot } = readKbRoots(env)
  const roots = { ...env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }
  const aliases = readScreenIdMap(repoRoot, specRoot)
  const reading: RemapReading = { screens: [...aliases], boundActions: serializeBoundActions(deriveBoundActions(repoRoot, specRoot, roots)), screenClaims: null, links: null }
  if (aliases.size > 0) {
    const isBeforeMapped = before !== undefined && existsSync(join(before, specRoot, '_migration', 'id-map.json'))
    reading.screenClaims = isBeforeMapped
      ? deriveScreenClaims(before, specRoot, aliases, roots, preConversionReading)
      : deriveScreenClaims(repoRoot, specRoot, aliases, roots, markdownReading)
  }
  if (before !== undefined) {
    const afterTree = after ?? repoRoot
    const resolvers = { before: new LinkResolver(before, kbRoot, specRoot), after: new LinkResolver(afterTree, kbRoot, specRoot) }
    const stamped = deriveClaimPayloads(before, specRoot, roots, preConversionReading)
    const converted = deriveClaimPayloads(before, specRoot, roots, conversionTextReading(resolvers.before))
    const previous = new Map<string, ClaimPayload>()
    for (const [id, payload] of stamped) previous.set(id, { ...payload, parts: converted.get(id)?.parts ?? payload.parts })
    const { restamps, changed } = planLinkRestamps(previous, deriveClaimPayloads(afterTree, specRoot, roots, markdownReading), resolvers)
    reading.links = { restamps: Object.fromEntries(restamps), changed: Object.fromEntries(changed) }
  }
  return reading
}
