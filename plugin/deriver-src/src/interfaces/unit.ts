import type { Requirement } from '@/interfaces/requirement'
import type { UnitMember } from '@/interfaces/unit-member'
import type { Population } from '@/types/population'
import type { UnitKind } from '@/types/unit-kind'

export interface Unit {
  kind: UnitKind
  id: string
  path: string
  module: string | null
  face: string | null
  population: Population | null
  datastore: string | null
  profiles: string[]
  requires: Requirement[]
  claims: number
  members?: UnitMember[] | undefined
}
