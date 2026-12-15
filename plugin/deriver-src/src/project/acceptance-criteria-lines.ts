import { sectionName } from '@/contracts/section-name'
import { visibleLines } from '@/contracts/visible-lines'

export function acceptanceCriteriaLines(source: string): string[] {
  const raw = source.split('\n')
  const end = raw[0] === '---' ? raw.indexOf('---', 1) : 0
  if (end < 0) return []
  const lines = raw.slice(end > 0 ? end + 1 : 0)
  const visible = visibleLines(lines.map((line) => line.replace(/\r$/, '')))
  const section: string[] = []
  let capture = false
  for (const [index, line] of lines.entries()) {
    const heading = visible[index] ?? ''
    if (heading.startsWith('## ') && sectionName(heading.slice(3).trim(), 'feature') === 'Acceptance criteria') capture = true
    else if (capture && heading.startsWith('## ')) break
    else if (capture) section.push(line)
  }
  return section
}
