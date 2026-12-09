import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { navigationThen } from '@/contracts/navigation-then'
import { normalizeText } from '@/contracts/normalize-text'
import { outcomeParts } from '@/contracts/outcome-parts'
import { paramReferences } from '@/contracts/param-references'
import { storeRead } from '@/contracts/store-read'
import { storeWrite } from '@/contracts/store-write'
import type { BindingOwner } from '@/interfaces/binding-owner'
import type { BindingRows } from '@/interfaces/binding-rows'

export function deriveBindingRows(context: DerivationContext, owner: BindingOwner): BindingRows {
  const doc = context.document
  const rows: BindingRows = { parameters: [], data: [], dispatches: [], navigation: [], states: [] }
  for (const subsection of doc.subsections('Bindings')) {
    for (const { cells } of doc.tables('Bindings', subsection)) {
      const key = normalizeText(cells[0]?.replaceAll('`', '') ?? '')
      if (!key) continue
      const second = cells[1] ?? ''
      const third = cells[2] ?? ''
      if (subsection === 'Parameters') {
        const placement = normalizeText(second.replaceAll('`', ''))
        const required = normalizeText(cells[3]?.replaceAll('`', '') ?? '')
        const notes = cells[4] ?? ''
        const type = context.type(third, `parameter \`${key}\``)
        rows.parameters.push({ key, in: placement, type, required, notes })
        context.claim(`${owner.id}/param/${key}`, 'test', placement, type?.name ?? '', required, notes)
      } else if (subsection === 'Data') {
        const action = dataSource(context, owner, second)
        rows.data.push({ key, action, notes: third, params: paramReferences(`${second} ${third}`) })
        context.claim(`${owner.id}/data/${key}`, 'test', action, third)
      } else if (subsection === 'Dispatches') {
        const action = actionReference(context, owner, second)
        const onSuccess = outcome(context, owner, cells[3] ?? '')
        const onError = outcome(context, owner, cells.slice(4).join('\u001f'))
        rows.dispatches.push({ key, action, trigger: third, on_success: onSuccess, on_error: onError })
        context.claim(`${owner.id}/dispatch/${key}`, 'test', action, third, onSuccess, onError)
      } else if (subsection === 'Navigation') {
        const target = navigationTarget(context, second)
        context.require('screen', target, !owner.shell)
        const params = paramReferences(second)
        const then = navigationThenOutcome(context, owner, cells[3] ?? '')
        rows.navigation.push({ key, target, trigger: third, params, then })
        const payload = [`${target}${passedParameters(params)}`, third]
        if (then !== 'none') payload.push(then)
        context.claim(`${owner.id}/nav/${key}`, 'test', ...payload)
      } else if (subsection === 'States') {
        rows.states.push({ key, when: second, presentation: third })
        context.claim(`${owner.id}/state/${key}`, 'test', second, third)
      }
    }
  }
  return rows
}

function dataSource(context: DerivationContext, owner: BindingOwner, cell: string): string {
  const key = storeRead(cell)
  if (key === null) return actionReference(context, owner, cell)
  context.require('store', owner.face)
  return `store:${key}`
}

function passedParameters(params: string[]): string {
  if (!params.length) return ''
  return `(${params.join(',')})`
}

function actionReference(context: DerivationContext, owner: BindingOwner, cell: string): string {
  const id = linkId(context, context.unit.path, cell).replaceAll('::', '.')
  if (id && context.findUnit('action', id) === undefined) context.refuse('DR-R2', `binding names action \`${id}\`, which resolves to no action descriptor`)
  if (!id && cell.trim()) context.refuse('DR-R2', `binding links \`${cell.trim()}\`, a file that does not exist, so it names no action descriptor`)
  context.require('action', id, !owner.shell)
  return id
}

function navigationTarget(context: DerivationContext, cell: string): string {
  if (!context.links(cell).length) return ''
  const id = linkId(context, context.unit.path, cell)
  if (!id) {
    context.refuse('DR-R3', `transition target \`${cell.trim()}\` links a file that does not exist, so it names no screen id`)
    return id
  }
  const resolved = context.resolveScreen(id)
  if (resolved === undefined) context.refuse('DR-R3', `transition target \`${id}\` resolves to no screen id in the vault`)
  return resolved ?? id
}

function outcome(context: DerivationContext, owner: BindingOwner, cell: string): string {
  const parts = outcomeParts(cell)
  if (!parts.length) return 'none'
  return parts.map((part) => outcomePart(context, owner, part)).join(';')
}

function outcomePart(context: DerivationContext, owner: BindingOwner, part: string): string {
  const write = storeWrite(part)
  if (write !== null) {
    context.require('store', owner.face)
    return `store-${write.form}:${write.key}`
  }
  if (context.links(part).length) {
    const target = navigationTarget(context, part)
    context.require('screen', target, !owner.shell)
    return `nav:${target}${passedParameters(paramReferences(part))}`
  }
  const match = /^(?:→ )?(state|refresh) (.*)$/.exec(part)
  if (match) return `${match[1] ?? ''}:${normalizeText(match[2]?.replaceAll('`', '') ?? '')}`
  return `unresolved:${part}`
}

function navigationThenOutcome(context: DerivationContext, owner: BindingOwner, cell: string): string {
  const parts = outcomeParts(cell)
  if (!parts.length) return 'none'
  return parts.map((part) => {
    const then = navigationThen(part)
    if (then === null) return `unresolved:${part}`
    context.require('store', owner.face)
    return `store-set:${then.key}<-${then.param}`
  }).join(';')
}
