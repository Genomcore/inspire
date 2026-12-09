import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { findWikilinks } from '@/kb/find-wikilinks'
import { listKbMarkdown } from '@/kb/list-kb-markdown'

export function listWikilinkFiles(repoRoot: string, kbRoot: string, specRoot: string): string[] {
  return listKbMarkdown(repoRoot, [kbRoot, specRoot])
    .filter((path) => findWikilinks(readFileSync(resolve(repoRoot, path), 'utf8')).length > 0)
}
