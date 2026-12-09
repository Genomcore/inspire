import { basename } from 'node:path'

import { sectionIds } from '@/contracts/section-ids'

const formats = new Set(sectionIds.map((row) => row.format))

export function sectionFormat(path: string): string | undefined {
  const name = basename(path, '.md')
  const extension = name.slice(name.lastIndexOf('.') + 1)
  return name.includes('.') && formats.has(extension) ? extension : undefined
}
