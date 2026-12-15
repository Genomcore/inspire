import type { FeatureSummary } from '@/interfaces/feature-summary'
import { readKbRoots } from '@/kb/read-kb-roots'
import { formatFeatureLines } from '@/project/format-feature-lines'
import { listFeatures } from '@/project/list-features'

export function runFeatures(repoRoot: string, args: readonly string[]): string | FeatureSummary[] {
  const lines = args[0] === '--lines'
  const summaries = listFeatures(repoRoot, readKbRoots().specRoot, args.slice(lines ? 1 : 0).join(' '))
  return lines ? formatFeatureLines(summaries) : summaries
}
