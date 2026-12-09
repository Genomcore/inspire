import { sectionIds } from '@/contracts/section-ids'

export function sectionName(heading: string, format: string | undefined, parent = ''): string {
  if (format === undefined) return heading
  const key = heading.replace(/:\s.*$/, '').replace(/:$/, '').trim()
  const row = sectionIds.find((candidate) => candidate.format === format && candidate.parent === parent && (candidate.id === key || candidate.name === key))
  return row === undefined ? heading : row.name
}
