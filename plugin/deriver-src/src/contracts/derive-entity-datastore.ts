import type { DerivationContext } from '@/contracts/derivation-context'
import { resolveEntityDatastore } from '@/contracts/resolve-entity-datastore'
import type { DatastoreResolution } from '@/types/datastore-resolution'

export function deriveEntityDatastore(context: DerivationContext): DatastoreResolution {
  const { unit } = context
  const resolution = resolveEntityDatastore(context.datastoreStack(), context.document)
  if (resolution.status === 'resolved') unit.datastore = resolution.datastore
  if (resolution.status === 'refused') {
    const remedy = `/inspire-domain update ${unit.id} for the entity's datastore: field; /inspire-bootstrap for stack.md's datastores:`
    for (const reason of resolution.reasons) context.refuse('DR-D3', reason, unit.path, remedy)
  }
  return resolution
}
