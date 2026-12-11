import type { DerivationContext } from '@/contracts/derivation-context'
import { bundleEntryActions } from '@/contracts/bundle-entry-actions'
import { bundleTypeProblem } from '@/contracts/bundle-type-problem'
import { deriveCliCommands } from '@/contracts/derive-cli-commands'
import { bundleType } from '@/kb/bundle-type'
import { compareText } from '@/planner/compare-text'

export function deriveBundle(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  const bundlePackage = doc.scalar('package')
  const typeProblem = bundleTypeProblem(context, unit.path)
  if (typeProblem !== null) context.refuse('DR-N3', typeProblem, unit.path, 'run /inspire-face type')
  if (!bundlePackage) context.refuse('DR-N1', 'bundle declares no `package`, so its mount claim names no application')
  const members = new Set<string>()
  for (const entry of doc.bullets('Actions')) {
    const resolved = bundleEntryActions(context, entry)
    if (resolved.length === 0) context.refuse('DR-N2', `\`## Actions\` entry \`${entry}\` resolves to no module or action`)
    for (const action of resolved) members.add(action)
  }
  if (!doc.bullets('Actions').length) context.refuse('DR-N2', 'bundle names no action: `## Actions` lists none')
  const sorted = [...members].sort(compareText)
  for (const action of sorted) context.require('action', action)
  context.claim(`${unit.id}/mount/every-action`, 'test', sorted.join(','), bundlePackage)
  if (typeProblem !== null || bundleType(unit.path) !== 'cli') return { purpose: doc.prose('Purpose'), members: sorted }
  return { purpose: doc.prose('Purpose'), members: sorted, commands: deriveCliCommands(context) }
}
