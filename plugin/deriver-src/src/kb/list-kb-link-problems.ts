import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { findWikilinks } from '@/kb/find-wikilinks'
import { listKbMarkdown } from '@/kb/list-kb-markdown'
import { parseLinks } from '@/kb/parse-links'

export function listKbLinkProblems(repoRoot: string, kbRoot: string, specRoot: string): Set<string> {
  const problems = new Set<string>()
  for (const path of listKbMarkdown(repoRoot, [kbRoot, specRoot])) {
    const text = readFileSync(resolve(repoRoot, path), 'utf8')
    if (findWikilinks(text).length > 0) problems.add(`${path} holds a wikilink`)
    for (const link of parseLinks(text, path)) {
      if (!existsSync(resolve(repoRoot, link.path))) problems.add(`${path} links to ${link.path}, which does not exist`)
    }
  }
  return problems
}
