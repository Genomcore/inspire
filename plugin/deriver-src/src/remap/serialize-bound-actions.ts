import type { BoundAction } from '@/interfaces/bound-action'
import type { SerializedBoundAction } from '@/interfaces/serialized-bound-action'

export function serializeBoundActions(actions: readonly BoundAction[]): SerializedBoundAction[] {
  return actions.map(({ id, profile, fingerprints }) => ({ id, profile, fingerprints: Object.fromEntries(fingerprints) }))
}
