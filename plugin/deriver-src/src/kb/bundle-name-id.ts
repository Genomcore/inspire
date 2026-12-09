import { basename } from 'node:path'

export function bundleNameId(path: string): string {
  const stem = basename(path, '.bundle.md')
  const dot = stem.lastIndexOf('.')
  if (dot === -1) return stem
  return stem.slice(0, dot)
}
