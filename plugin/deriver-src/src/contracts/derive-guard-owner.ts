import type { DerivationContext } from '@/contracts/derivation-context'
import { isGuardedAction } from '@/contracts/is-guarded-action'
import { readGuardOwners } from '@/contracts/read-guard-owners'

export function deriveGuardOwner(context: DerivationContext): string | undefined {
  const profilePath = context.binding?.profile ?? context.privateBindingProfile
  if (profilePath === undefined) return undefined
  const owners = readGuardOwners(context.read(profilePath))
  if (owners.length === 0) return undefined
  const { unit } = context
  if (context.binding === undefined || !isGuardedAction(context.document)) return owners.length === 1 && owners[0] === unit.id ? unit.id : undefined
  const owner = owners[0] ?? ''
  if (owners.length > 1) {
    refuseOwner(context, profilePath, `has ${String(owners.length)} \`**Guard owner:**\` lines; one action builds the guard`)
    return undefined
  }
  const ownerPath = context.findUnit('action', owner)
  if (ownerPath === undefined) {
    refuseOwner(context, profilePath, `names \`${owner}\` on \`**Guard owner:**\`, which is no action of ${context.specRoot}`)
    return undefined
  }
  if (isGuardedAction(context.read(ownerPath))) {
    refuseOwner(context, profilePath, `names \`${owner}\` on \`**Guard owner:**\`, an action whose guard is not public`)
    return undefined
  }
  context.require('action', owner)
  return owner
}

function refuseOwner(context: DerivationContext, profilePath: string, problem: string): void {
  context.refuse('DR-B2', `## Bindings in ${profilePath} ${problem}`, profilePath,
    `name on one \`**Guard owner:**\` line in ## Bindings one action of ${context.specRoot} that is not a guarded action`)
}
