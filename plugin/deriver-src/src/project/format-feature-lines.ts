import type { FeatureSummary } from '@/interfaces/feature-summary'

export function formatFeatureLines(summaries: readonly FeatureSummary[]): string {
  return summaries.map((summary) => `${summary.id}  ${summary.title}  [${summary.priority ?? 'none'}]  ${summary.state ?? 'none'}\n`).join('')
}
