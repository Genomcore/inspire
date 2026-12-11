import type { MarkdownDocument } from '@/contracts/markdown-document'
import type { DatastoreStack } from '@/interfaces/datastore-stack'
import type { DatastoreResolution } from '@/types/datastore-resolution'

export function resolveEntityDatastore(stack: DatastoreStack, entity: MarkdownDocument): DatastoreResolution {
  const named = entity.scalar('datastore')
  const { stacks, defaultDatastore } = stack
  if (stacks.size === 0) return resolveWithoutDatastores(named, defaultDatastore)
  if (named !== '' && !stacks.has(named)) return refused(`datastore: \`${named}\` is not in stack.md's datastores:`)
  const datastore = named === '' ? defaultDatastore : named
  if (datastore === '') return refused(`stack.md declares ${String(stacks.size)} datastores and no default_datastore:, so the entity must name one with datastore:`)
  const stackId = stacks.get(datastore)
  if (stackId === undefined) return refused(`the entity names no datastore, and default_datastore: \`${datastore}\` is not in stack.md's datastores:`)
  if (!stack.profiles.has(stackId)) return refused(`datastore \`${datastore}\` maps to stack id \`${stackId}\`, which stack.md's profiles: does not list`)
  if (!stack.persisted.has(stackId)) return refused(`datastore \`${datastore}\` maps to stack id \`${stackId}\`, and no stack skill with stack: ${stackId} has a ## Persistence section`)
  return { status: 'resolved', datastore, stack: stackId, isDefault: datastore === defaultDatastore }
}

function resolveWithoutDatastores(named: string, defaultDatastore: string): DatastoreResolution {
  const reasons: string[] = []
  if (defaultDatastore !== '') reasons.push(`stack.md sets default_datastore: \`${defaultDatastore}\` and declares no datastores:`)
  if (named !== '') reasons.push(`datastore: \`${named}\`, and stack.md declares no datastores:`)
  if (reasons.length === 0) return { status: 'none' }
  return { status: 'refused', reasons }
}

function refused(reason: string): DatastoreResolution {
  return { status: 'refused', reasons: [reason] }
}
