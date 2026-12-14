import { readFileSync } from 'node:fs'

import { scanMarkdown } from '@/kb/scan-markdown'

export function linkRecord(file: string): string {
  const scan = scanMarkdown(readFileSync(file, 'utf8'))
  const links = scan.links.map(({ line, form, target, text }) => ({ line, form, target, text }))
  const code = scan.code.map(({ kind, from, to, text }) => {
    if (kind === 'span') return { kind, from, to, text }
    return { kind, from, to }
  })
  return `${JSON.stringify({ links, code })}\n`
}
