import { readFileSync } from 'node:fs'

import { byteLinkPath } from '@/kb/byte-link-path'
import { escapeField } from '@/kb/escape-field'
import { scanMarkdown } from '@/kb/scan-markdown'

export function linkPositions(file: string, name: string): string {
  const source = readFileSync(file, 'latin1')
  const scan = scanMarkdown(source)
  const starts = [0]
  for (let at = source.indexOf('\n'); at !== -1; at = source.indexOf('\n', at + 1)) starts.push(at + 1)
  const rows = [`F\t${escapeField(name)}\n`]
  for (const link of scan.links) {
    const column = link.start - (starts[link.line - 1] ?? 0) + 1
    const length = link.end - link.start
    const frontmatter = link.line > 1 && link.line < scan.frontmatterEnd ? 1 : 0
    if (link.form === 'wiki') rows.push(`W\t${link.line}\t${frontmatter}\t${column}\t${length}\n`)
    else if (!link.nested) {
      const bracket = (link.form === 'embed' ? 1 : 0) + link.written.length + 2
      rows.push(`M\t${link.line}\t${frontmatter}\t${column}\t${length}\t${bracket}\t${escapeField(link.target)}\t${escapeField(byteLinkPath(link.target))}\n`)
    }
  }
  rows.push(`C\t${scan.wikilinksInCode}\n`)
  return rows.join('')
}
