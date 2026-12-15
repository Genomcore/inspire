import { MarkdownDocument } from '@/contracts/markdown-document'
import type { FeatureCriterion } from '@/interfaces/feature-criterion'
import type { FeatureReading } from '@/interfaces/feature-reading'
import { typedName } from '@/kb/typed-name'
import { acceptanceCriteriaLines } from '@/project/acceptance-criteria-lines'
import { frontmatterId } from '@/project/frontmatter-id'

const criterionLine = /^-[ \t\v\f\r]+\[[ xX]\]/
const keyedCriterion = /^-[ \t\v\f\r]+\[[ xX]\][ \t\v\f\r]*(AC-[0-9]+):?([ \t\v\f\r].*)?$/s

export function readFeature(path: string, source: string): FeatureReading {
  const document = new MarkdownDocument(source, (text) => text, 'feature')
  const id = frontmatterId(source) || typedName(path)
  const criteria: FeatureCriterion[] = []
  const untraceable: number[] = []
  const lines = acceptanceCriteriaLines(source).filter((line) => criterionLine.test(line))
  lines.forEach((line, index) => {
    const match = keyedCriterion.exec(line)
    const key = match?.[1]
    if (key === undefined) untraceable.push(index + 1)
    else criteria.push({ id: `${id}/${key}`, key, text: (match?.[2] ?? '').trim() })
  })
  return {
    id,
    title: readTitle(document, id),
    path,
    priority: nullWhenEmpty(document.header('**Priority:**')),
    state: nullWhenEmpty(document.header('**State:**')),
    criteria,
    untraceable,
  }
}

function readTitle(document: MarkdownDocument, id: string): string {
  const title = document.header('# ')
  const prefix = `${id}:`
  return title.startsWith(prefix) ? title.slice(prefix.length).trim() : title
}

function nullWhenEmpty(value: string): string | null {
  return value === '' ? null : value
}
