import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import type { ContractHead } from '@/interfaces/contract-head'

export const touchedEntityWords = ['exists', 'absent', 'state', 'created', 'updated', 'deleted']
const entityWords = [...touchedEntityWords, 'unchanged', 'references']

export function requiredIds(context: DerivationContext, path: string, requires: unknown): string[] {
  if (!Array.isArray(requires)) return []
  return requires.filter((dependency): dependency is string => typeof dependency === 'string' && dependency !== '').map((dependency) => linkId(context, path, dependency).replaceAll('::', '.'))
}

export function requireNamedEntities(context: DerivationContext, entries: readonly { head: ContractHead | null }[]): void {
  const ids = new Set(entries.flatMap(({ head }) => (head !== null && entityWords.includes(head.word) && head.args[0] ? [head.args[0].replaceAll('::', '.')] : [])))
  for (const id of ids) {
    const path = context.entityPath(id)
    if (path !== undefined) context.require('entity', id, !requiredIds(context, path, context.read(path).metadata.requires).includes(context.unit.id))
  }
}
