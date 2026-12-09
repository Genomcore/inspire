import type { KbUnit } from '@/interfaces/kb-unit'

export interface KbInventory {
  schema: 'inspire-factory.kb-inventory/2'
  project: string
  scope: string[]
  units: KbUnit[]
}
