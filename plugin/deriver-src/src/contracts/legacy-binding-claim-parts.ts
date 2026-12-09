import type { BindingAction } from '@/interfaces/binding-action'
import type { BindingClaim } from '@/interfaces/binding-claim'

export function legacyBindingClaimParts(action: BindingAction, text: string): BindingClaim[] {
  return [
    { suffix: 'binding/route', parts: ['route', action.inputs, text] },
    { suffix: 'binding/dispatch', parts: ['dispatch', text] },
    { suffix: 'binding/guard', parts: ['guard', action.roles, text] },
  ]
}
