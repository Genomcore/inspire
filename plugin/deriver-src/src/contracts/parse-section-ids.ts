import type { SectionId } from '@/interfaces/section-id'

export function parseSectionIds(table: string): SectionId[] {
  const rows: SectionId[] = []
  for (const line of table.split('\n')) {
    if (line === '') continue
    const [format = '', id = '', name = '', parent = ''] = line.split('\t')
    rows.push({ format, id, name, parent })
  }
  return rows
}
