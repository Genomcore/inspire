import { posix } from 'node:path'

import type { KbLink } from '@/interfaces/kb-link'
import { scanMarkdown } from '@/kb/scan-markdown'

export function parseLinks(text: string, from: string): KbLink[] {
  const links: KbLink[] = []
  for (const link of scanMarkdown(text).links) {
    if (link.form === 'wiki') continue
    const embed = link.form === 'embed'
    const start = embed ? link.start + 1 : link.start
    links.push({ target: link.target, text: link.text, written: link.written, embed, path: joinPath(from, link.path), start, end: link.end })
  }
  return links
}

function joinPath(from: string, path: string): string {
  const joined = path.startsWith('/') ? posix.normalize(path).slice(1) : posix.normalize(posix.join(posix.dirname(from), path))
  const trimmed = joined.replace(/\/+$/, '')
  return trimmed === '' ? '.' : trimmed
}
