import { basename } from 'node:path'

import { typedName } from '@/kb/typed-name'

export function isSpecFile(path: string): boolean {
  const name = basename(path)
  if (!name.endsWith('.md') || name.endsWith('.template.md')) return false
  return name.endsWith('.adr.rationale.md') || typedName(name) !== name.slice(0, -'.md'.length)
}
