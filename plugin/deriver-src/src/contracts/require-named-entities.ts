import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import type { ContractHead } from '@/interfaces/contract-head'

const entityWords = ['exists', 'absent', 'state', 'created', 'updated', 'deleted', 'unchanged', 'references']

export function requireNamedEntities(context: DerivationContext, entries: readonly { head: ContractHead | null }[]): void {
  for (const { head } of entries) {
    const id = head !== null && entityWords.includes(head.word) ? head.args[0]?.replaceAll('::', '.') ?? '' : ''
    const path = id ? context.entityPath(id) : undefined
    if (path !== undefined) context.require('entity', id, !requiresThisUnit(context, path))
  }
}

function requiresThisUnit(context: DerivationContext, path: string): boolean {
  const requires = context.read(path).metadata.requires
  if (!Array.isArray(requires)) return false
  return requires.some((dependency) => typeof dependency === 'string' && linkId(context, path, dependency).replaceAll('::', '.') === context.unit.id)
}
