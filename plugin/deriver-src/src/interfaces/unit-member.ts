import type { UnitKind } from '@/types/unit-kind'

export interface UnitMember {
  kind: Exclude<UnitKind, 'update'>
  id: string
  path: string
  follows?: string[] | undefined
  moved_entities?: string[] | undefined
  deferred_references?: string[] | undefined
  unbuilt?: true | undefined
}
