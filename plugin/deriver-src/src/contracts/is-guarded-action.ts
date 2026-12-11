import type { MarkdownDocument } from '@/contracts/markdown-document'

const guardHeads: ReadonlySet<string> = new Set(['actor'])

export function isGuardedAction(doc: MarkdownDocument): boolean {
  return doc.entries('Preconditions').some(({ head }) => guardHeads.has(head?.word ?? ''))
}
