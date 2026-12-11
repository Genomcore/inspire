import { bindingClaimParts } from '@/contracts/binding-claim-parts'
import type { DerivationContext } from '@/contracts/derivation-context'
import { findBindingProfile } from '@/contracts/find-binding-profile'
import { scanApiBundles } from '@/contracts/scan-api-bundles'
import type { BindingAction } from '@/interfaces/binding-action'
import type { ContractHead } from '@/interfaces/contract-head'
import { compareText } from '@/planner/compare-text'
import type { BindingExposure } from '@/types/binding-exposure'

export function deriveBindings(
  context: DerivationContext,
  inputNames: string[],
  preconditions: { head: ContractHead | null }[],
): BindingExposure {
  const profile = findBindingProfile(context)
  if (profile === undefined) return 'none'
  const bundles = scanApiBundles(context)
  for (const { path, message } of bundles.problems) context.refuse('DR-N3', message, path, 'run /inspire-face type')
  if (bundles.apiBundles === 0) {
    const stackPath = `${context.kbRoot}/00_bootstrap/stack.md`
    context.refuse('DR-N4', `the backend skill ${profile.path} declares ## Bindings, and no {id}.api.bundle.md exists, so every action would be private`, stackPath, 'run /inspire-face type')
  }
  if (!bundles.listed) {
    context.privateBindingProfile = profile.path
    return 'private'
  }
  const action = bindingAction(context, inputNames, preconditions)
  context.binding = { action, profile: profile.path }
  for (const { suffix, parts } of bindingClaimParts(action, profile.rule)) {
    context.claim(`${context.unit.id}/${suffix}`, 'test', ...parts)
  }
  return 'exposed'
}

function bindingAction(context: DerivationContext, inputNames: string[], preconditions: { head: ContractHead | null }[]): BindingAction {
  const inputs = [...new Set(inputNames.filter((name) => name !== ''))].sort(compareText).join(',')
  const actorRoles = preconditions
    .filter(({ head }) => head?.word === 'actor')
    .map(({ head }) => head?.args[0] ?? '')
    .filter((role) => role !== '')
  const roles = [...new Set(actorRoles)].sort(compareText)
  return {
    entity: context.unit.entity ?? '',
    verb: context.unit.action ?? '',
    inputs,
    roles: roles.length > 0 ? roles.join(',') : 'public',
  }
}
