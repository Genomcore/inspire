import type { MarkdownDocument } from '@/contracts/markdown-document'
import type { Datastores } from '@/interfaces/datastores'

export function readDatastores(stack: MarkdownDocument | undefined): Datastores {
  const stacks = new Map<string, string>()
  const declared = stack?.metadata.datastores
  if (declared !== null && typeof declared === 'object' && !Array.isArray(declared)) {
    for (const [datastore, value] of Object.entries(declared)) stacks.set(datastore, stackId(value))
  }
  const named = stack?.scalar('default_datastore') ?? ''
  const single = stacks.size === 1 ? [...stacks.keys()][0] ?? '' : ''
  return { stacks, defaultDatastore: named === '' ? single : named }
}

function stackId(value: unknown): string {
  if (typeof value === 'string') return value
  return typeof value === 'number' ? String(value) : ''
}
