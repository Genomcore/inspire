import type { DerivationContext } from '@/contracts/derivation-context'
import type { MarkdownDocument } from '@/contracts/markdown-document'
import { parseHead } from '@/contracts/parse-head'
import { resolveEntityDatastore } from '@/contracts/resolve-entity-datastore'
import { splitArguments } from '@/contracts/split-arguments'
import type { EntityEmbeddingResolution } from '@/types/entity-embedding-resolution'

const perRowConstraints = new Set(['unique', 'immutable'])

export function resolveEntityEmbedding(context: DerivationContext, entity: MarkdownDocument, path: string): EntityEmbeddingResolution {
  const parent = entity.scalar('embedded_in').replaceAll('::', '.')
  if (parent === '') return { status: 'none' }
  const parentPath = context.entityPath(parent)
  if (parentPath === undefined || parentPath === path) {
    return { status: 'embedded', parent, found: false, placement: { status: 'none' }, reasons: [`embedded_in: \`${parent}\` names no other entity document`] }
  }
  const parentDocument = context.read(parentPath)
  const placement = resolveEntityDatastore(context.datastoreStack(), parentDocument)
  const reasons: string[] = []
  if (parentDocument.scalar('embedded_in') !== '') reasons.push(`embedded_in: \`${parent}\` names an entity that is itself embedded; embedding is one level deep`)
  const named = entity.scalar('datastore')
  if (named !== '' && placement.status !== 'refused') {
    const theirs = placement.status === 'resolved' ? placement.datastore : ''
    if (named !== theirs) reasons.push(`datastore: \`${named}\`, and the rows live in \`${parent}\`'s row, in datastore \`${theirs || 'none'}\``)
  }
  for (const field of fieldNames(entity)) {
    if (field === 'id') continue
    for (const word of constraintWords(entity, field)) {
      if (perRowConstraints.has(word)) reasons.push(`\`${field}\` carries \`${word}\`, which no store enforces on one element of an array; state the rule as an invariant`)
    }
  }
  return { status: 'embedded', parent, found: true, placement, reasons }
}

function fieldNames(entity: MarkdownDocument): string[] {
  return entity.tables('Fields').map(({ cells }) => cells[0]?.replaceAll('`', '') ?? '').filter(Boolean)
}

function constraintWords(entity: MarkdownDocument, field: string): string[] {
  return splitArguments(entity.constraints('Fields', field).list ?? '').filter(Boolean).map((token) => parseHead(token).word)
}
