import type { BindingRow } from '@/interfaces/binding-row'

export interface BindingRule {
  routes: BindingRow[]
  plurals: BindingRow[]
  guards: BindingRow[]
}
