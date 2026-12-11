import { basename } from 'node:path'

const typedExtensions = new Set(['action', 'adr', 'bundle', 'component', 'entity', 'face', 'feature', 'layout', 'module', 'pattern', 'process', 'screen', 'store', 'template'])

export function typedName(path: string): string {
  const name = basename(path, '.md')
  const extension = name.slice(name.lastIndexOf('.') + 1)
  if (!name.includes('.') || !typedExtensions.has(extension)) return name
  return name.slice(0, name.lastIndexOf('.'))
}
