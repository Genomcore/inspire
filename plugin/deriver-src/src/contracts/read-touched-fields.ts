import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import type { MarkdownDocument } from '@/contracts/markdown-document'
import type { TouchedField } from '@/interfaces/touched-field'

export function readTouchedFields(context: DerivationContext, doc: MarkdownDocument, path: string): TouchedField[] {
  const fields: TouchedField[] = []
  let id = ''
  let asInput = ''
  let effect = ''
  const lines = [...doc.section('Entities')]
  for (const [index, line] of lines.entries()) {
    const heading = /^###\s+/.exec(line)?.[0]
    if (heading !== undefined && context.links(line, path)[0]?.start === heading.length) {
      id = linkId(context, path, line).replaceAll('::', '.')
      if (!id) context.refuse('DR-R1', `## Entities links \`${line.slice(heading.length).trim()}\`, a file that does not exist, so it names no entity document`, path)
      asInput = ''
      effect = ''
      continue
    }
    if (line.startsWith('**As input:**')) {
      asInput = line.slice('**As input:**'.length).split('·')[0]?.trim() ?? ''
      effect = line.split('**Effect:**')[1]?.trim() ?? ''
    } else if (line.startsWith('**Effect:**')) effect = line.slice('**Effect:**'.length).trim()
    if (!id || !/^\|\s*`?[A-Za-z_][A-Za-z0-9_]*`?\s*\|/.test(line)) continue
    const cells = line.replace(/^\|\s*|\s*\|$/g, '').split(/\s*\|\s*/)
    const field = cells[0]?.replace(/^`|`$/g, '') ?? ''
    const isHeader = /^\|\s*:?-{3,}/.test(lines[index + 1] ?? '')
    if (isHeader || cells.length < 3) continue
    fields.push({
      id, field,
      touch: cells[1] ?? '',
      type: cells[2]?.replace(/^`|`$/g, '') ?? '',
      mapping: cells[3]?.replaceAll('`', '') ?? '',
      notes: cells[4] ?? '',
      asInput, effect,
    })
  }
  return fields
}
