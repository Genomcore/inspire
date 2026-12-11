import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { linkIds } from '@/contracts/link-ids'
import { validateBindingRows } from '@/contracts/validate-binding-rows'
import { typedName } from '@/kb/typed-name'

export function validateScreen(context: DerivationContext): void {
  validateIdentity(context)
  const doc = context.document
  const missing = ['Purpose', 'Bindings'].filter((name) => !doc.hasSection(name)).map((name) => `## ${name}`)
  if (!doc.visible.some((line) => line.startsWith('# '))) missing.push('H1 title')
  if (!doc.visible.some((line) => line.startsWith('**Features:**'))) missing.push('**Features:** line')
  if (missing.length) context.refuse('DR-S4', `screen file missing required part(s): ${missing.join(',')}`)
  const empty = ['Purpose', 'Bindings'].filter((name) => doc.hasSection(name) && !doc.section(name).some((line) => line.trim()))
  if (empty.length) context.refuse('DR-S4', `screen file has empty section(s): ${empty.join(',')}`)
  if (doc.hasSection('Instantiation')) context.refuse('DR-S5', 'screen file carries a retired section: ## Instantiation — its declarations move to keyed ## Bindings rows')
  const keys = validateBindingRows(context, { id: context.unit.id, face: context.unit.face ?? '', shell: false })
  validatePatternJoin(context, keys)
}

function validateIdentity(context: DerivationContext): void {
  const { document: doc, unit } = context
  const missing = ['id', 'module', 'screen', 'lifecycle'].filter((name) => !doc.scalar(name))
  if (missing.length) context.refuse('DR-S1', `screen missing frontmatter field(s): ${missing.join(',')}`)
  const lifecycle = doc.scalar('lifecycle')
  if (lifecycle && !['draft', 'accepted', 'stable', 'superseded'].includes(lifecycle)) context.refuse('DR-S2', `invalid screen lifecycle value: '${lifecycle}'`)
  const id = doc.scalar('id')
  const module = doc.scalar('module')
  const screen = doc.scalar('screen')
  const face = faceOf(id)
  if (id && !/^[^.]+\.[^.]+$/.test(id)) context.refuse('DR-S2', `screen id shape: '${id}' is not '{face}.{slug}'`)
  else if (id && !context.faceIds().has(face)) context.refuse('DR-S2', `screen id '${id}' names face '${face}', which no *.face.md declares`)
  if (lifecycle === 'superseded') {
    const replacement = linkId(context, unit.path, doc.scalar('superseded_by'))
    if (!replacement || context.resolveScreen(replacement) === undefined) context.refuse('DR-S2', 'screen superseded without a resolving superseded_by screen id')
  }
  const title = doc.visible.find((line) => line.startsWith('# ')) ?? ''
  if (/`\/[^`]*`/.test(title)) context.refuse('DR-S3', 'screen carries an authored route in the H1 — routes derive from module + screen')
  for (const candidate of context.candidates) {
    if (candidate.kind !== 'screen' || candidate.path === unit.path) continue
    const other = context.read(candidate.path)
    if (id && other.scalar('id') === id) context.refuse('DR-S2', `duplicate screen id: '${id}' is also declared by ${candidate.path}`)
    const sameRoute = module && screen && other.scalar('module') === module && other.scalar('screen') === screen
    const sameFace = faceOf(other.scalar('id')) === face
    if (sameRoute && sameFace) {
      context.refuse('DR-S2', `route collision: '${module}/${screen}' is derived by this screen and by ${candidate.path} in the same face`)
    }
  }
}

function faceOf(id: string): string {
  return id.split('.')[0] ?? ''
}

function validatePatternJoin(context: DerivationContext, keys: Map<string, Set<string>>): void {
  const doc = context.document
  if (!doc.hasSection('Bindings')) return
  const pattern = linkIds(context, context.unit.path, doc.header('**Pattern:**'))[0]
  const path = pattern ? context.catalogPath(pattern) : undefined
  if (path) {
    for (const { cells } of context.read(path).tables('Regions')) {
      if (cells[1]?.replaceAll('`', '').toLowerCase() !== 'required') continue
      const kinds = (cells[2] ?? '').replaceAll('`', '').toLowerCase().split(/[,|\s]+/).filter((kind) => ['data', 'dispatch', 'nav'].includes(kind))
      const subsectionByKind: Record<string, string> = { data: 'Data', dispatch: 'Dispatches', nav: 'Navigation' }
      const have = kinds.some((kind) => keys.get(subsectionByKind[kind] ?? '')?.size)
      if (kinds.length && !have) context.refuse('DR-S11', `pattern join: required region '${cells[0] ?? ''}' of ${typedName(path)} accepts ${kinds.join(' ')} and this screen declares no such binding`)
    }
  }
  if (context.unit.lifecycle === 'stable') {
    for (const component of linkIds(context, context.unit.path, doc.header('**Components:**'))) {
      const path = context.catalogPath(component)
      if (path && context.read(path).header('**State:**') === 'to-extract') context.refuse('DR-S12', `stable screen declares a to-extract component: ${typedName(path)} is not implemented yet`)
    }
  }
}
