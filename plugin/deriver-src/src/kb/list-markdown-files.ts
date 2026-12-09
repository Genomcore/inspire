import { type Dirent, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { isMissingFile } from '@/errors/is-missing-file'

export function listMarkdownFiles(repoRoot: string, directory: string): string[] {
  const files: string[] = []
  const pending = [directory]
  while (pending.length > 0) {
    const relative = pending.pop() ?? ''
    for (const entry of readEntries(resolve(repoRoot, relative), relative === directory)) {
      const child = `${relative}/${entry.name}`
      if (entry.isDirectory()) pending.push(child)
      else if (entry.isFile() && entry.name.endsWith('.md')) files.push(child)
    }
  }
  return files
}

function readEntries(path: string, isRoot: boolean): Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true })
  } catch (error) {
    if (isRoot && isMissingFile(error)) return []
    throw error
  }
}
