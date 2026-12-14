import { normalizeText } from '@/contracts/normalize-text'
import type { ClaimPayload } from '@/interfaces/claim-payload'
import type { ConversionLink } from '@/interfaces/conversion-link'
import { renderLinks } from '@/kb/render-links'
import type { LinkResolver } from '@/remap/link-resolver'
import { parseConversionLinks } from '@/remap/parse-conversion-links'

export function planLinkRestamps(
  before: ReadonlyMap<string, ClaimPayload>,
  after: ReadonlyMap<string, ClaimPayload>,
  resolvers: { before: LinkResolver, after: LinkResolver },
): { restamps: Map<string, { from: string, to: string }>, changed: Map<string, string> } {
  const restamps = new Map<string, { from: string, to: string }>()
  const changed = new Map<string, string>()
  for (const [id, current] of after) {
    const previous = before.get(id)
    if (previous === undefined || previous.fingerprint === current.fingerprint) continue
    const was = canonical(previous, resolvers.before)
    const now = canonical(current, resolvers.after)
    if (was.length === now.length && was.every((part, index) => part === now[index])) restamps.set(id, { from: previous.fingerprint, to: current.fingerprint })
    else changed.set(id, previous.fingerprint)
  }
  return { restamps, changed }
}

function canonical(payload: ClaimPayload, resolver: LinkResolver): string[] {
  return payload.parts.map((part) => normalizeText(renderLinks(part, parseConversionLinks(part, payload.path), (link) => rendered(link, resolver.id(link)))))
}

function rendered(link: ConversionLink, id: string): string {
  if (id === '') return link.unlinked
  return `${link.embed ? '!' : ''}${link.text}\u0000${id}\u0000`
}
