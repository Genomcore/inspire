import { deriveBindings } from '@/contracts/derive-bindings'
import { deriveConstraints } from '@/contracts/derive-constraints'
import { deriveEntityDatastore } from '@/contracts/derive-entity-datastore'
import { deriveEntityEmbedding } from '@/contracts/derive-entity-embedding'
import { deriveEntries } from '@/contracts/derive-entries'
import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { readTouchedFields } from '@/contracts/read-touched-fields'
import { requireNamedEntities } from '@/contracts/require-named-entities'
import { resolveEntityDatastore } from '@/contracts/resolve-entity-datastore'
import { resolveEntityEmbedding } from '@/contracts/resolve-entity-embedding'
import { validateDomain } from '@/contracts/validate-domain'

export function deriveDomain(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  const requires = doc.metadata.requires
  if (Array.isArray(requires)) {
    for (const dependency of requires) {
      if (typeof dependency === 'string' && dependency) context.require('action', linkId(context, unit.path, dependency).replaceAll('::', '.'))
    }
  }
  const embedding = unit.kind === 'entity' ? deriveEntityEmbedding(context) : undefined
  const datastore = unit.kind === 'entity' && embedding?.status === 'none' ? deriveEntityDatastore(context) : undefined
  validateDomain(context, doc, unit.kind, unit.path)
  if (unit.kind === 'entity') {
    const fields = doc.tables('Fields').filter(({ cells }) => cells[0]).map(({ cells }) => {
      const name = cells[0]?.replaceAll('`', '') ?? ''
      return {
        name,
        type: context.type(cells[1] ?? '', `field \`${name}\``),
        notes: cells.slice(2).join('\u001f'),
        constraints: deriveConstraints(context, doc, 'Fields', name, `${unit.id}/field`),
      }
    })
    const invariants = deriveEntries(context, doc, 'Invariants', `${unit.id}/inv`)
    if (embedding?.status === 'embedded') {
      const stack = embedding.placement.status === 'resolved' ? embedding.placement.stack : ''
      context.claim(`${unit.id}/embedded`, 'store', 'embedded', embedding.parent, stack)
    }
    else if (datastore?.status === 'resolved' && !datastore.isDefault) context.claim(`${unit.id}/datastore`, 'store', 'datastore', datastore.datastore, datastore.stack)
    return { purpose: doc.prose('Purpose'), fields, invariants }
  }
  const inputs = doc.tables('Inputs').filter(({ cells }) => cells[0]).map(({ header, cells }) => {
    const name = cells[0]?.replaceAll('`', '') ?? ''
    const hasRequiredColumn = header[2] === 'Required'
    const required = hasRequiredColumn ? cells[2] ?? '' : ''
    const description = hasRequiredColumn ? cells.slice(3).join('\u001f') : cells[2] ?? ''
    return {
      name,
      type: context.type(cells[1] ?? '', `input \`${name}\``),
      required,
      description,
      constraints: deriveConstraints(context, doc, 'Inputs', name, `${unit.id}/input`),
    }
  })
  const outputs = doc.tables('Outputs').filter(({ cells }) => cells[0]).map(({ cells }) => {
    const name = cells[0]?.replaceAll('`', '') ?? ''
    return {
      name,
      type: context.type(cells[1] ?? '', `output \`${name}\``),
      description: cells.slice(2).join('\u001f'),
    }
  })
  const touched = readTouchedFields(context, doc, unit.path)
  const groups = [...new Set(touched.map((field) => `${field.id}\u001f${field.asInput}\u001f${field.effect}`))].sort()
  const entities: Record<string, unknown>[] = []
  for (const group of groups) {
    const [id = '', asInput = '', effect = ''] = group.split('\u001f')
    context.require('entity', id)
    const path = context.entityPath(id)
    if (path === undefined) {
      context.refuse('DR-R1', `## Entities names \`${id}\`, which resolves to no entity document on disk`)
      continue
    }
    const entity = context.read(path)
    validateDomain(context, entity, 'entity', path)
    const fields = touched.filter((field) => field.id === id).map((field) => ({
      field: field.field,
      touch: field.touch,
      type: context.type(field.type, `\`${id}\` field \`${field.field}\``),
      mapping: field.mapping,
      notes: field.notes,
      constraints: deriveConstraints(context, entity, 'Fields', field.field),
    }))
    const touchedEntity: Record<string, unknown> = { id, as_input: asInput, effect, fields }
    const embedding = resolveEntityEmbedding(context, entity, path)
    const placement = embedding.status === 'embedded' ? embedding.placement : resolveEntityDatastore(context.datastoreStack(), entity)
    if (placement.status === 'resolved') touchedEntity.datastore = placement.datastore
    if (embedding.status === 'embedded') touchedEntity.embedded_in = embedding.parent
    entities.push(touchedEntity)
  }
  const outputText = doc.section('Outputs').join('\n')
  const outputEntity = !outputs.length && context.links(outputText).length ? linkId(context, unit.path, outputText).replaceAll('::', '.') : null
  if (outputEntity === '') context.refuse('DR-R1', '## Outputs links a file that does not exist, so it names no entity document')
  const preconditions = deriveEntries(context, doc, 'Preconditions', `${unit.id}/pre`)
  const behavior = deriveEntries(context, doc, 'Behavior', `${unit.id}/step`)
  const postconditions = deriveEntries(context, doc, 'Postconditions', `${unit.id}/post`)
  const errors = deriveEntries(context, doc, 'Errors', `${unit.id}/error`)
  requireNamedEntities(context, [...preconditions, ...postconditions, ...errors])
  const exposure = deriveBindings(context, inputs.map(({ name }) => name), preconditions)
  const content: Record<string, unknown> = {
    purpose: doc.prose('Purpose'),
    inputs,
    outputs: { entity: outputEntity, fields: outputs },
    entities,
    preconditions,
    behavior,
    postconditions,
    errors,
  }
  if (exposure === 'private') content.private = true
  return content
}
