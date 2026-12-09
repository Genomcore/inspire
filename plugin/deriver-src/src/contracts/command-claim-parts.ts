import type { MarkdownDocument } from '@/contracts/markdown-document'
import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { compareText } from '@/planner/compare-text'

export function commandClaimParts(context: DerivationContext, command: string, actionPath: string, action: MarkdownDocument): string[] {
  const inputs = firstCells(action, 'Inputs')
  const outputFields = firstCells(action, 'Outputs')
  const outputText = action.section('Outputs').join('\n')
  const hasOutputLink = outputFields.length === 0 && context.links(outputText, actionPath).length > 0
  const outputEntity = hasOutputLink ? linkId(context, actionPath, outputText).replaceAll('::', '.') : ''
  return ['command', command, inputs.join(','), outputEntity, outputFields.join(',')]
}

function firstCells(doc: MarkdownDocument, section: string): string[] {
  const names = doc.tables(section)
    .map(({ cells }) => cells[0]?.replaceAll('`', '') ?? '')
    .filter((name) => name !== '')
  return [...new Set(names)].sort(compareText)
}
