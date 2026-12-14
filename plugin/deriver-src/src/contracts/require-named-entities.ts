import type { DerivationContext } from '@/contracts/derivation-context'
import { requiredIds } from '@/contracts/required-ids'
import { touchedEntityWords } from '@/contracts/touched-entity-words'
import type { ContractHead } from '@/interfaces/contract-head'

const entityWords = [...touchedEntityWords, 'unchanged', 'references']

export function requireNamedEntities(context: DerivationContext, entries: readonly { head: ContractHead | null }[]): void {
  const ids = new Set(entries.flatMap(({ head }) => (head !== null && entityWords.includes(head.word) && head.args[0] ? [head.args[0].replaceAll('::', '.')] : [])))
  for (const id of ids) {
    const path = context.entityPath(id)
    if (path !== undefined) context.require('entity', id, !requiredIds(context, path, context.read(path).metadata.requires).includes(context.unit.id))
  }
}
