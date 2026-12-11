import { createHash } from 'node:crypto'

import { normalizeText } from '@/contracts/normalize-text'
import { reduceSpecLinks } from '@/kb/reduce-spec-links'

export function fingerprintPayload(parts: readonly string[]): string {
  let payload = ''
  for (const part of parts) payload = `${payload ? `${payload}\u001e` : ''}${normalizeText(reduceSpecLinks(part))}`
  return `sha256:${createHash('sha256').update(payload).digest('hex')}`
}
