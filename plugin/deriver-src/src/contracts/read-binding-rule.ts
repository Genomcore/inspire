import type { MarkdownDocument } from '@/contracts/markdown-document'
import { normalizeText } from '@/contracts/normalize-text'
import type { BindingRow } from '@/interfaces/binding-row'
import type { BindingRule } from '@/interfaces/binding-rule'

export function readBindingRule(doc: MarkdownDocument): BindingRule {
  const subsections = doc.subsections('Bindings')
  const tabled = ['Routes', 'Plurals', 'Guard'].some((name) => subsections.includes(name))
  if (!tabled) {
    const rows = readRows(doc)
    return { routes: rows, plurals: rows, guards: rows }
  }
  return { routes: readRows(doc, 'Routes'), plurals: readRows(doc, 'Plurals'), guards: readRows(doc, 'Guard') }
}

function readRows(doc: MarkdownDocument, subsection?: string): BindingRow[] {
  const rows: BindingRow[] = []
  for (const { cells } of doc.tables('Bindings', subsection)) {
    const values = cells.map((cell) => normalizeText(cell.replaceAll('`', '')))
    const key = values[0] ?? ''
    if (key === '') continue
    rows.push({ key, text: values.join(' | ') })
  }
  return rows
}
