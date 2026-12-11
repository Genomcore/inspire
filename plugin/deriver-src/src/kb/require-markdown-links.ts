import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { PlannerError } from '@/errors/planner-error'
import { findWikilinks } from '@/kb/find-wikilinks'
import { listKbMarkdown } from '@/kb/list-kb-markdown'

const named = 5

export function requireMarkdownLinks(repoRoot: string, kbRoot: string, specRoot: string): void {
  const holding = listKbMarkdown(repoRoot, [kbRoot, specRoot])
    .filter((path) => findWikilinks(readFileSync(resolve(repoRoot, path), 'utf8')).length > 0)
  if (holding.length === 0) return
  const more = holding.length > named ? ` and ${String(holding.length - named)} more` : ''
  throw new PlannerError(5, `the knowledge base still holds wikilinks, which this INSPIRE Factory does not read (${holding.slice(0, named).join(', ')}${more}): run /inspire:migrate to convert them to relative Markdown links.`)
}
