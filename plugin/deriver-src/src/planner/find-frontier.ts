import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { listMarkdownFiles } from '@/kb/list-markdown-files'
import { referencedKind } from '@/kb/referenced-kind'
import { compareText } from '@/planner/compare-text'
import type { FrontierUnit } from '@/types/frontier-unit'
import type { UnitKind } from '@/types/unit-kind'

const catalogKinds: ReadonlySet<UnitKind> = new Set(['component', 'pattern', 'layout'])

export function findFrontier(repoRoot: string, specRoot: string, acceptedOnly = true): FrontierUnit[] {
  const candidates: FrontierUnit[] = []
  for (const path of listMarkdownFiles(repoRoot, specRoot)) {
    const kind = referencedKind(path)
    if (kind !== null) candidates.push({ kind, path })
  }
  return candidates
    .filter((unit) => !acceptedOnly || isAccepted(resolve(repoRoot, unit.path), unit.kind))
    .sort((left, right) => compareText(`${left.path}\t${left.kind}`, `${right.path}\t${right.kind}`))
}

function isAccepted(file: string, kind: UnitKind): boolean {
  const lines = readFileSync(file, 'utf8').split('\n')
  if (catalogKinds.has(kind)) {
    const state = lines.find((line) => line.startsWith('**State:**'))?.slice('**State:**'.length).trim()
    return state === 'to-extract'
  }
  if (lines[0] !== '---') {
    return false
  }
  const end = lines.indexOf('---', 1)
  const frontmatter = lines.slice(1, end === -1 ? undefined : end)
  const declared = frontmatter.find((line) => line.startsWith('lifecycle:'))
  const lifecycle = declared?.slice('lifecycle:'.length).replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2')
  return lifecycle === 'accepted'
}
