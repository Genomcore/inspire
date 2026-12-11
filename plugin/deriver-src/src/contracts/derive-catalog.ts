import { catalogName } from '@/contracts/catalog-name'
import type { DerivationContext } from '@/contracts/derivation-context'
import { linkIds } from '@/contracts/link-ids'
import { normalizeText } from '@/contracts/normalize-text'
import { refuseCatalogState } from '@/contracts/refuse-catalog-state'

export function deriveCatalog(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  refuseCatalogState(context)
  const common = { purpose: normalizeText(doc.header('**Purpose:**')), structure: doc.bullets('Structure'), variants: doc.bullets('Variants') }
  if (unit.kind === 'component') {
    const props = catalogRows(context, 'API / Slots', 'prop').map(([name = '', carries = '']) => {
      context.claim(`${unit.id}/prop/${name}`, 'test', carries)
      return { name, carries: normalizeText(carries) }
    })
    if (!props.length) context.refuse('DR-C2', 'component entry declares no `## API / Slots` props table, and its props are the whole of what it owns')
    const states = catalogRows(context, 'States', 'state').map(([key = '', when = '', presentation = '']) => {
      context.claim(`${unit.id}/state/${key}`, 'test', when, presentation)
      return { key, when: normalizeText(when), presentation: normalizeText(presentation) }
    })
    requireComponents(context, '**Components:**', true)
    requireComponents(context, '**Deferred components:**', false)
    return { ...common, props, states }
  }
  for (const link of linkIds(context, unit.path, doc.header('**Components:**'))) context.require('component', catalogName(link))
  const invalid: string[] = []
  const regions = catalogRows(context, 'Regions', 'region').map(([region = '', rawFill = '', rawAccepts = '', holds = '']) => {
    const fill = normalizeText(rawFill.replaceAll('`', ''))
    const accepts = normalizeText(rawAccepts.replaceAll('`', ''))
    if (fill && !['required', 'optional', '-', '—'].includes(fill.toLowerCase())) invalid.push(`Fill \`${fill}\``)
    for (const token of accepts.toLowerCase().split(/[,|\s]+/).filter(Boolean)) {
      if (!['data', 'dispatch', 'nav', 'static', '-', '—'].includes(token)) invalid.push(`Accepts \`${token}\``)
    }
    context.claim(`${unit.id}/region/${region}`, 'test', fill, accepts, holds)
    return { region, fill, accepts, holds: normalizeText(holds) }
  })
  if (!regions.length) context.refuse('DR-C3', 'pattern entry declares no `## Regions` table, so it has no holes to inject and nothing to join a screen against')
  if (invalid.length) context.refuse('DR-C5', `region value outside the closed vocabulary: ${invalid.join(', ')} — \`Fill\` is required|optional, \`Accepts\` is one or more of data|dispatch|nav|static`)
  return { ...common, regions }
}

function requireComponents(context: DerivationContext, header: string, ordering: boolean): void {
  const { document: doc, unit } = context
  for (const link of linkIds(context, unit.path, doc.header(header))) {
    const id = catalogName(link)
    if (id !== unit.id) context.require('component', id, ordering)
  }
}

function catalogRows(context: DerivationContext, section: string, what: string): string[][] {
  const seen = new Set<string>()
  const rows: string[][] = []
  for (const { cells } of context.document.tables(section)) {
    const key = normalizeText(cells[0]?.replaceAll('`', '') ?? '')
    if (!key) context.refuse('DR-C4', `a ${what} row carries no key, so nothing can cite the claim it makes`)
    else if (seen.has(key)) context.refuse('DR-C4', `${what} key \`${key}\` is declared twice, so one of the two claims can never be told from the other`)
    else {
      seen.add(key)
      rows.push([key, ...cells.slice(1)])
    }
  }
  return rows
}
