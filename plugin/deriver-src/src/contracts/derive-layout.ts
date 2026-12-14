import { catalogName } from '@/contracts/catalog-name'
import type { DerivationContext } from '@/contracts/derivation-context'
import { deriveBindingRows } from '@/contracts/derive-binding-rows'
import { layoutKey } from '@/contracts/layout-key'
import { linkIds } from '@/contracts/link-ids'
import { normalizeText } from '@/contracts/normalize-text'
import { refuseCatalogState } from '@/contracts/refuse-catalog-state'
import { validateBindingRows } from '@/contracts/validate-binding-rows'
import type { BindingRows } from '@/interfaces/binding-rows'

export function deriveLayout(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  refuseCatalogState(context)
  for (const link of linkIds(context, unit.path, doc.header('**Pattern:**'))) context.require('pattern', catalogName(link))
  for (const link of linkIds(context, unit.path, doc.header('**Components:**'))) context.require('component', catalogName(link))
  const geometry = layoutRows(context, 'Geometry', 'geometry', true).map(([element = '', property = '', value = '', source = '', key = '']) => {
    context.claim(`${unit.id}/geometry/${key}`, 'test', value)
    return { element: normalizeText(element.replaceAll('`', '')), property: normalizeText(property), value: normalizeText(value), source: normalizeText(source) }
  })
  if (!geometry.length) context.refuse('DR-C6', 'layout entry declares no `## Geometry` table, and its measurements are the whole of what it owns')
  const breakpointRows = layoutRows(context, 'Breakpoints', 'breakpoint', false)
  const changes = new Map<string, string[]>()
  for (const [, , change = '', , key = ''] of breakpointRows) changes.set(key, [...changes.get(key) ?? [], change])
  for (const [key, keyChanges] of changes) context.claim(`${unit.id}/breakpoint/${key}`, 'test', ...keyChanges)
  const breakpoints = breakpointRows.map(([range = '', region = '', change = '', source = '']) => (
    { range: normalizeText(range), region: normalizeText(region.replaceAll('`', '')), change: normalizeText(change), source: normalizeText(source) }
  ))
  const bindings = shellBindings(context)
  if (context.isShellLayout(unit.id)) context.claim(`${unit.id}/mount/every-route`, 'test', 'every route')
  const content: Record<string, unknown> = {
    purpose: normalizeText(doc.header('**Purpose:**')),
    frame: doc.bullets('Frame'),
    geometry,
    breakpoints,
    composition: doc.bullets('Composition'),
    variants: doc.bullets('Variants'),
  }
  if (bindings !== undefined) content.bindings = bindings
  return content
}

function shellBindings(context: DerivationContext): Omit<BindingRows, 'parameters'> | undefined {
  if (!context.document.hasSection('Bindings')) return undefined
  const faces = shellFaces(context)
  const face = faces[0]
  if (faces.length !== 1 || face === undefined) {
    context.refuse('DR-K4', "shell binds data for several faces: name one face in 'faces:' — each face's shell binds its own store and bundles")
    return undefined
  }
  const owner = { id: context.unit.id, face, shell: true }
  validateBindingRows(context, owner)
  const { data, dispatches, navigation, states } = deriveBindingRows(context, owner)
  return { data, dispatches, navigation, states }
}

function shellFaces(context: DerivationContext): string[] {
  const declared = context.document.metadata.faces
  if (Array.isArray(declared)) return declared.map(String)
  if (typeof declared === 'string' && declared.trim()) return [declared.trim()]
  return [...context.faceIds()]
}

function layoutRows(context: DerivationContext, section: string, what: string, unique: boolean): string[][] {
  const seen = new Set<string>()
  const rows: string[][] = []
  for (const { cells } of context.document.tables(section)) {
    const first = layoutKey(cells[0] ?? '')
    const second = layoutKey(cells[1] ?? '')
    const key = first && second ? `${first}/${second}` : ''
    if (!key) context.refuse('DR-C4', `a ${what} row carries no key, so nothing can cite the claim it makes`)
    else if (unique && seen.has(key)) context.refuse('DR-C4', `${what} key \`${key}\` is declared twice, so one of the two claims can never be told from the other`)
    else {
      seen.add(key)
      rows.push([cells[0] ?? '', cells[1] ?? '', cells[2] ?? '', cells[3] ?? '', key])
    }
  }
  return rows
}
