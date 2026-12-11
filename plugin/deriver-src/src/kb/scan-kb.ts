import { existsSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

import { missingUnit } from '@/kb/missing-unit'
import { parseLinks } from '@/kb/parse-links'
import { readKbRoots } from '@/kb/read-kb-roots'
import { requireConceptLayout } from '@/kb/require-concept-layout'
import { requireMarkdownLinks } from '@/kb/require-markdown-links'
import { deriveCommand } from '@/contracts/derive-command'
import { scanUnit } from '@/kb/scan-unit'
import type { KbInventory } from '@/interfaces/kb-inventory'
import { findFrontier } from '@/planner/find-frontier'
import { createTaskQueue } from '@/solver/create-task-queue'

export async function scanKb(project: string, env: Record<string, string | undefined> = process.env, command: readonly string[] = deriveCommand): Promise<KbInventory> {
  const { kbRoot, specRoot } = readKbRoots(env)
  requireConceptLayout(project, kbRoot)
  requireMarkdownLinks(project, kbRoot, specRoot)
  const frontier = findFrontier(project, specRoot, false)
  const queue = createTaskQueue(4)
  const units = await Promise.all(frontier.map((unit) => queue(() => scanUnit(project, command, unit, env))))
  const byPath = new Map(units.map((unit) => [unit.path, unit]))
  const byId = new Map(units.map((unit) => [unit.id, unit]))
  if (byId.size !== units.length) throw new Error('Duplicate unit ids in knowledge base')
  const files = new Set<string>()
  for (const root of new Set([kbRoot, specRoot])) {
    for (const path of new Bun.Glob('**/*.md').scanSync({ cwd: resolve(project, root) })) files.add(`${root}/${path}`)
  }
  for (const path of [...files].sort()) {
    const source = byPath.get(path)
    const body = readFileSync(resolve(project, path), 'utf8')
    for (const link of parseLinks(body, path)) {
      if (!existsSync(resolve(project, link.path))) {
        source?.diagnostics.push(`Broken link: ${link.target} names no file (${link.path}), so it names no unit.`)
        continue
      }
      const target = byPath.get(link.path)
      if (target === undefined) continue
      if (source !== undefined && target.id !== source.id && !source.requires.some((entry) => entry.id === target.id)) source.requires.push({ kind: target.kind, id: target.id, ordering: false })
      if (!target.referenced_by.includes(path)) target.referenced_by.push(path)
    }
  }
  for (const unit of [...units]) {
    for (const requirement of unit.requires) {
      if (byId.has(requirement.id)) continue
      const placeholder = missingUnit(requirement)
      byId.set(placeholder.id, placeholder)
      units.push(placeholder)
    }
  }
  units.sort((left, right) => left.id.localeCompare(right.id))
  return { schema: 'inspire-factory.kb-inventory/2', project: basename(resolve(project)), scope: [...new Set([kbRoot, specRoot])], units }
}
