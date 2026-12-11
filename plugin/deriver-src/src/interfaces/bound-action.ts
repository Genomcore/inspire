import type { BindingAction } from '@/interfaces/binding-action'

export interface BoundAction {
  id: string
  action: BindingAction
  profile: string
  fingerprints: Map<string, string>
}
