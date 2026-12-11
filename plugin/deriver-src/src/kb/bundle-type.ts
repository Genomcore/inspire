import { basename } from 'node:path'

export function bundleType(path: string): string {
  const stem = basename(path, '.bundle.md')
  const dot = stem.lastIndexOf('.')
  if (dot === -1) return ''
  return stem.slice(dot + 1)
}
