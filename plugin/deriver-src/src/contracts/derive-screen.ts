import { catalogName } from '@/contracts/catalog-name'
import type { DerivationContext } from '@/contracts/derivation-context'
import { deriveBindingRows } from '@/contracts/derive-binding-rows'
import { linkIds } from '@/contracts/link-ids'
import { normalizeText } from '@/contracts/normalize-text'
import { validateScreen } from '@/contracts/validate-screen'

export function deriveScreen(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  validateScreen(context)
  const target = linkIds(context, unit.path, doc.header('**Pattern:**'))[0]
  let pattern = null
  if (target === '') context.refuse('DR-R4', `**Pattern:** links \`${doc.header('**Pattern:**')}\`, a file that does not exist, so it names no pattern entry`)
  else if (target) {
    const path = context.catalogPath(target) ?? null
    if (path === null) context.refuse('DR-R4', `**Pattern:** names \`${target}\`, which resolves to no pattern entry`)
    pattern = { id: catalogName(target), path }
    context.require('pattern', pattern.id)
  }
  const layouts = linkIds(context, unit.path, doc.header('**Layout:**')).map((target) => {
    const path = context.catalogPath(target, ['layout']) ?? null
    if (path === null) context.refuse('DR-R4', `**Layout:** names \`${target || doc.header('**Layout:**')}\`, which resolves to no layout entry`)
    const id = catalogName(target)
    context.require('layout', id)
    return { id, path }
  })
  const shell = context.shellLayoutOf(unit.face ?? '')
  if (context.catalogPath(shell, ['layout']) !== undefined) context.require('layout', shell)
  const components = linkIds(context, unit.path, doc.header('**Components:**')).map((target) => {
    const path = context.catalogPath(target) ?? null
    if (path === null) context.refuse('DR-R4', `**Components:** names \`${target || doc.header('**Components:**')}\`, which resolves to no component entry`)
    const id = catalogName(target)
    context.require('component', id)
    return { id, path, state: path === null ? '' : context.read(path).header('**State:**') }
  })
  const bindings = deriveBindingRows(context, { id: unit.id, face: unit.face ?? '', shell: false })
  return {
    purpose: doc.prose('Purpose'),
    features: doc.header('**Features:**').split(',').map(normalizeText).filter(Boolean),
    pattern,
    layouts,
    components,
    bindings,
    route: deriveRoute(unit.module, unit.screen, bindings.parameters),
  }
}

function deriveRoute(module: string | undefined, screen: string | undefined, parameters: Record<string, unknown>[]): Record<string, unknown> {
  const path = parameters.filter((parameter) => parameter.in === 'path').map((parameter) => String(parameter.key))
  const segments = path.map((key) => `/{${key}}`).join('')
  return { module, screen, default: `/${module ?? ''}/${screen ?? ''}${segments}`, path }
}
