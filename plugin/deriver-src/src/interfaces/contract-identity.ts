import type { UnitKind } from '@/types/unit-kind'

export interface ContractIdentity {
  kind: UnitKind
  id: string
  path: string
  lifecycle: string
  module?: string
  entity?: string
  action?: string
  face?: string
  screen?: string
  population?: string
  datastore?: string
  embedded_in?: string
  state?: string
  package?: string
}
