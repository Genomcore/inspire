import { readFileSync } from 'node:fs'

import { byteLinkPath } from '@/kb/byte-link-path'
import { joinLinkPath } from '@/kb/join-link-path'
import { scanMarkdown } from '@/kb/scan-markdown'

const fromRepositoryRoot = '\u001d'

export function linkRows(file: string, wikilinks: boolean): string {
  const slash = file.lastIndexOf('/')
  const directory = slash === -1 ? '.' : file.slice(0, slash)
  const rows: string[] = []
  for (const link of scanMarkdown(readFileSync(file, 'latin1')).links) {
    if (link.form === 'wiki' && !wikilinks) continue
    let path = ''
    if (link.form !== 'wiki') {
      const written = byteLinkPath(link.target)
      path = joinLinkPath(directory, written)
      if (written.startsWith('/')) path = `${fromRepositoryRoot}${path}`
    }
    const target = link.target.replaceAll('\t', ' ')
    const text = link.text.replaceAll('\t', ' ')
    rows.push(`${link.line}\t${link.form}\t${target}\t${text === '' ? target : text}\t${path}\n`)
  }
  return rows.join('')
}
