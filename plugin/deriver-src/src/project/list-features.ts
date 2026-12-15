import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { DerivationError } from '@/errors/derivation-error'
import type { FeatureSummary } from '@/interfaces/feature-summary'
import { listKbMarkdown } from '@/kb/list-kb-markdown'
import { readFeature } from '@/project/read-feature'

export function listFeatures(repoRoot: string, specRoot: string, text = ''): FeatureSummary[] {
  if (!statSync(resolve(repoRoot, specRoot), { throwIfNoEntry: false })?.isDirectory()) {
    throw new DerivationError(5, `Specification root is not a directory: ${specRoot}`)
  }
  const needle = text.toLowerCase()
  return listKbMarkdown(repoRoot, [specRoot])
    .filter((path) => path.endsWith('.feature.md'))
    .map((path) => summarize(path, readFileSync(resolve(repoRoot, path), 'utf8')))
    .filter((summary) => summary.id.toLowerCase().includes(needle) || summary.title.toLowerCase().includes(needle))
    .sort(byIdThenPath)
}

function summarize(path: string, source: string): FeatureSummary {
  const { id, title, priority, state } = readFeature(path, source)
  return { id, title, path, priority, state }
}

function byIdThenPath(left: FeatureSummary, right: FeatureSummary): number {
  if (left.id !== right.id) return left.id < right.id ? -1 : 1
  if (left.path === right.path) return 0
  return left.path < right.path ? -1 : 1
}
