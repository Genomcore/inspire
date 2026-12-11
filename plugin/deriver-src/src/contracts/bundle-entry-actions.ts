import type { DerivationContext } from '@/contracts/derivation-context'

export function bundleEntryActions(context: DerivationContext, entry: string, from: string = context.unit.path): string[] {
  const actions: string[] = []
  for (const { target: id } of context.links(entry, from)) {
    if (!id) continue
    if (id.includes('.')) {
      if (context.findUnit('action', id) !== undefined) actions.push(id)
      continue
    }
    actions.push(...moduleActions(context, id))
  }
  return actions
}

function moduleActions(context: DerivationContext, module: string): string[] {
  return context.candidates
    .filter((candidate) => candidate.kind === 'action')
    .map((candidate) => context.artifactId('action', candidate.path))
    .filter((id) => id.startsWith(`${module}.`))
}
