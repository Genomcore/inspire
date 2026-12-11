import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { navigationThen } from '@/contracts/navigation-then'
import { outcomeParts } from '@/contracts/outcome-parts'
import { paramReferences } from '@/contracts/param-references'
import { storeRead } from '@/contracts/store-read'
import { storeWrite } from '@/contracts/store-write'
import type { BindingOwner } from '@/interfaces/binding-owner'
import type { StoreKeyKind } from '@/types/store-key-kind'

const sections = ['Parameters', 'Data', 'Dispatches', 'Navigation', 'States']

export function validateBindingRows(context: DerivationContext, owner: BindingOwner): Map<string, Set<string>> {
  const doc = context.document
  let subsection = ''
  for (const line of doc.section('Bindings')) {
    if (line.startsWith('### ')) subsection = line.slice(4).trim()
    if (!subsection && /^\s*\|/.test(line)) context.refuse('DR-S6', 'binding rows sit under no subsection: every row belongs to ### Parameters, ### Data, ### Dispatches, ### Navigation or ### States')
  }
  const keys = new Map<string, Set<string>>()
  for (const name of doc.subsections('Bindings')) {
    if (!sections.includes(name)) context.refuse('DR-S6', `unknown bindings subsection: '### ${name}' (the set is closed: Parameters Data Dispatches Navigation States)`)
    if (owner.shell && name === 'Parameters') context.refuse('DR-S6', "shell declares parameters: no route opens the shell, so its '## Bindings' has no '### Parameters'")
    const seen = keys.get(name) ?? new Set<string>()
    keys.set(name, seen)
    for (const { cells } of doc.tables('Bindings', name)) {
      const key = cells[0]?.replaceAll('`', '').trim() ?? ''
      if (!key) context.refuse('DR-S7', `binding row has no key: a row under '### ${name}' declares nothing to key a claim on`)
      else if (seen.has(key)) context.refuse('DR-S7', `duplicate binding key: '${key}' is used twice under '### ${name}'`)
      seen.add(key)
    }
  }
  const store = context.storeKeys(owner.face)
  for (const { cells } of doc.tables('Bindings', 'Data')) {
    const key = storeRead(cells[1] ?? '')
    if (key !== null) requireStoreKey(context, owner, store, key, 'reads', undefined)
  }
  for (const { cells } of doc.tables('Bindings', 'Dispatches')) {
    const key = cells[0]?.replaceAll('`', '').trim() ?? ''
    validateOutcome(context, owner, store, cells[3] ?? '', keys, key, true)
    validateOutcome(context, owner, store, cells.slice(4).join('\u001f'), keys, key, false)
  }
  for (const { cells } of doc.tables('Bindings', 'Navigation')) {
    const target = cells[1] ?? ''
    if (!hasLink(context, target) || linkId(context, context.unit.path, target).includes('/')) context.refuse('DR-S9', `navigation target is not a screen id: '${target}' — targets are linked screen ids, never routes`)
    for (const part of outcomeParts(cells[3] ?? '')) {
      const then = navigationThen(part)
      if (then === null) context.refuse('DR-S8', `navigation Then: '${part}' is not 'set store \`{key}\` from param \`{param}\`'`)
      else requireStoreKey(context, owner, store, then.key, 'sets', 'client')
    }
  }
  for (const { cells } of doc.tables('Bindings', 'States')) {
    const when = cells[1] ?? ''
    const references = Array.from(when.matchAll(/`([^`]+)`/g), (match) => match[1] ?? '')
    const observesBinding = references.some((key) => keys.get('Data')?.has(key) || keys.get('Dispatches')?.has(key) || keys.get('Parameters')?.has(key))
    if (!/[dD]eviation/.test(when) && !observesBinding) {
      const key = cells[0]?.replaceAll('`', '') ?? ''
      context.refuse('DR-S10', `state not anchored: '${key}' names no declared data key, dispatch key, parameter or deviation in its When`)
    }
  }
  validateParameters(context, keys)
  return keys
}

function requireStoreKey(context: DerivationContext, owner: BindingOwner, store: ReadonlyMap<string, StoreKeyKind> | undefined, key: string, use: string, want: StoreKeyKind | undefined): void {
  const what = owner.shell ? 'shell' : 'screen'
  if (store === undefined) {
    context.refuse('DR-K3', `${what} ${use} store key '${key}', and face '${owner.face}' has no store (${owner.face}.store.md)`)
    return
  }
  const kind = store.get(key)
  if (kind === undefined) context.refuse('DR-K3', `${what} ${use} store key '${key}', which the store of face '${owner.face}' does not declare`)
  else if (want !== undefined && kind !== want) context.refuse('DR-K3', `${what} ${use} store key '${key}', which is a ${kind} key — only a ${want} key can be`)
}

function validateParameters(context: DerivationContext, keys: Map<string, Set<string>>): void {
  const doc = context.document
  for (const { cells } of doc.tables('Bindings', 'Parameters')) {
    const key = cells[0]?.replaceAll('`', '').trim() ?? ''
    if (!key) continue
    const placement = cells[1]?.replaceAll('`', '').trim() ?? ''
    const required = cells[3]?.replaceAll('`', '').trim().toLowerCase() ?? ''
    if (placement !== 'path' && placement !== 'query') context.refuse('DR-S13', `parameter placement: '${key}' is in '${placement}' — a parameter travels in 'path' or 'query'`)
    if (required !== 'yes' && required !== 'no') context.refuse('DR-S13', `parameter required value: '${key}' says '${required}' — required is 'yes' or 'no'`)
    if (placement === 'path' && required === 'no') {
      context.refuse('DR-S13', `parameter optional in path: '${key}' is a path segment, and a path segment cannot be absent — make it required or move it to the query`)
    }
  }
  for (const { cells } of doc.tables('Bindings', 'Data')) {
    const key = cells[0]?.replaceAll('`', '').trim() ?? ''
    for (const reference of paramReferences(cells.slice(1).join(' '))) {
      if (!keys.get('Parameters')?.has(reference)) {
        context.refuse('DR-S14', `undeclared parameter: data row '${key}' relies on param '${reference}', which this screen does not declare under '### Parameters'`)
      }
    }
  }
  for (const { cells } of doc.tables('Bindings', 'Navigation')) {
    const where = `navigation '${cells[0]?.replaceAll('`', '').trim() ?? ''}'`
    validateTargetParameters(context, cells[1] ?? '', paramReferences(`${cells[1] ?? ''} ${cells[3] ?? ''}`), where)
  }
  for (const { cells } of doc.tables('Bindings', 'Dispatches')) {
    const where = `dispatch '${cells[0]?.replaceAll('`', '').trim() ?? ''}'`
    for (const outcome of [cells[3] ?? '', cells.slice(4).join('\u001f')]) {
      for (const part of outcomeParts(outcome)) {
        if (hasLink(context, part)) validateTargetParameters(context, part, paramReferences(part), where)
      }
    }
  }
}

function validateTargetParameters(context: DerivationContext, cell: string, references: string[], where: string): void {
  if (!hasLink(context, cell)) return
  const target = linkId(context, context.unit.path, cell)
  const path = target ? context.findUnit('screen', target) : undefined
  if (path === undefined) return
  const declared = new Set(context.read(path).tables('Bindings', 'Parameters').map(({ cells }) => cells[0]?.replaceAll('`', '').trim() ?? ''))
  for (const reference of references) {
    if (!declared.has(reference)) {
      context.refuse('DR-S14', `undeclared parameter: ${where} passes param '${reference}', which ${target} does not declare under '### Parameters'`)
    }
  }
}

function hasLink(context: DerivationContext, cell: string): boolean {
  return context.links(cell).length > 0
}

function validateOutcome(context: DerivationContext, owner: BindingOwner, store: ReadonlyMap<string, StoreKeyKind> | undefined, cell: string, keys: Map<string, Set<string>>, dispatch: string, success: boolean): void {
  let moves = 0
  for (const outcome of outcomeParts(cell)) {
    const write = storeWrite(outcome)
    if (write !== null) {
      if (!success) context.refuse('DR-S8', `store write on error: '${outcome}' — a dispatch writes the store on success only`)
      else requireStoreKey(context, owner, store, write.key, write.form === 'set' ? 'sets' : 'refreshes', write.form === 'refresh' ? 'server' : undefined)
      continue
    }
    if (hasLink(context, outcome)) {
      moves += 1
      if (linkId(context, context.unit.path, outcome).includes('/')) context.refuse('DR-S8', `navigate outcome is route-shaped: '${linkId(context, context.unit.path, outcome)}' — an outcome names a screen id, never a route`)
      continue
    }
    const match = /^(?:→ )?(state|refresh) (.*)$/.exec(outcome)
    if (match) {
      if (match[1] === 'state') moves += 1
      const key = match[2]?.replaceAll('`', '').trim() ?? ''
      const section = match[1] === 'state' ? 'States' : 'Data'
      if (!keys.get(section)?.has(key)) context.refuse('DR-S8', `unresolved outcome: '${key}' is not declared under '### ${section}'`)
    } else {
      context.refuse('DR-S8', `unresolved outcome: '${outcome}' is none of '→ {link to a screen}', 'state \`{key}\`', 'refresh \`{key}\`', 'set store \`{key}\`' or 'refresh store \`{key}\`'`)
    }
  }
  if (moves > 1) context.refuse('DR-S8', `two outcomes leave one dispatch: '${dispatch}' navigates or enters a state twice on one side`)
}
