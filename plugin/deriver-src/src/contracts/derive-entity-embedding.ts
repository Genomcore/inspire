import type { DerivationContext } from '@/contracts/derivation-context'
import { resolveEntityEmbedding } from '@/contracts/resolve-entity-embedding'
import type { EntityEmbeddingResolution } from '@/types/entity-embedding-resolution'

export function deriveEntityEmbedding(context: DerivationContext): EntityEmbeddingResolution {
  const { unit } = context
  const resolution = resolveEntityEmbedding(context, context.document, unit.path)
  if (resolution.status === 'none') return resolution
  unit.embedded_in = resolution.parent
  if (resolution.placement.status === 'resolved') unit.datastore = resolution.placement.datastore
  if (resolution.found) context.require('entity', resolution.parent)
  const remedy = `/inspire-domain update ${unit.id} for the entity's embedded_in:, datastore: or field constraints`
  for (const reason of resolution.reasons) context.refuse('DR-D4', reason, unit.path, remedy)
  return resolution
}
